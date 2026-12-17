import { pool } from '../config/db.js';
import { verifyStudentCode } from './results.controller.js';

const invalidCredentials = { message: 'The student code or PIN is incorrect.' };

function parseLocalDateTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00Z`);
  if (Number.isNaN(date.valueOf())) return null;
  return value.replace('T', ' ') + ':00';
}

async function linkedStudent(userId) {
  const [rows] = await pool.execute('SELECT student_id AS id FROM student_account_links WHERE user_id = ? LIMIT 1', [userId]);
  return rows[0] ?? null;
}

async function eligibleMarks(studentId) {
  const [rows] = await pool.execute(
    `SELECT m.id AS markId, ex.id AS examinationId, ex.name AS examination,
            t.name AS termName, ay.name AS academicYear, c.name AS className,
            sub.name AS subject, m.score, es.max_marks AS maxMarks,
            w.opens_at AS opensAt, w.closes_at AS closesAt
       FROM marks m
       INNER JOIN student_enrollments e ON e.id = m.student_enrollment_id AND e.student_id = m.student_id
       INNER JOIN examinations ex ON ex.id = (
         SELECT es2.examination_id FROM exam_subjects es2 WHERE es2.id = m.exam_subject_id
       )
       INNER JOIN exam_subjects es ON es.id = m.exam_subject_id
       INNER JOIN terms t ON t.id = ex.term_id
       INNER JOIN academic_years ay ON ay.id = t.academic_year_id
       INNER JOIN class_subjects cs ON cs.id = es.class_subject_id AND cs.class_id = e.class_id AND cs.academic_year_id = e.academic_year_id
       INNER JOIN subjects sub ON sub.id = cs.subject_id
       INNER JOIN classes c ON c.id = e.class_id
       INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.term_id = t.id AND p.status = 'published'
       INNER JOIN mark_appeal_windows w ON w.examination_id = ex.id AND NOW() BETWEEN w.opens_at AND w.closes_at
       INNER JOIN staff st ON st.id = cs.teacher_staff_id AND st.status = 'active'
      WHERE e.student_id = ? AND e.status IN ('active','completed')
        AND NOT EXISTS (SELECT 1 FROM mark_appeals ma WHERE ma.mark_id = m.id)
      ORDER BY ay.start_date DESC, t.start_date DESC, ex.start_date, sub.name`,
    [studentId]
  );
  return rows.map((row) => ({
    ...row,
    score: Number(row.score),
    maxMarks: Number(row.maxMarks),
  }));
}

async function createAppeal(studentId, markId, reason, actorUserId, ipAddress) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[eligible]] = await connection.execute(
      `SELECT m.id, m.student_id AS studentId, cs.teacher_staff_id AS teacherStaffId
         FROM marks m
         INNER JOIN student_enrollments e ON e.id = m.student_enrollment_id AND e.student_id = m.student_id
         INNER JOIN exam_subjects es ON es.id = m.exam_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id AND cs.class_id = e.class_id AND cs.academic_year_id = e.academic_year_id
         INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.term_id = t.id AND p.status = 'published'
         INNER JOIN mark_appeal_windows w ON w.examination_id = ex.id AND NOW() BETWEEN w.opens_at AND w.closes_at
         INNER JOIN staff st ON st.id = cs.teacher_staff_id AND st.status = 'active'
        WHERE m.id = ? AND e.student_id = ? AND e.status IN ('active','completed')
        FOR UPDATE`,
      [markId, studentId]
    );
    if (!eligible) {
      await connection.rollback();
      return { status: 409, message: 'This mark is not available for appeal. Check that results are published and the appeal period is open.' };
    }
    const [existing] = await connection.execute('SELECT id FROM mark_appeals WHERE mark_id = ? LIMIT 1', [markId]);
    if (existing.length) {
      await connection.rollback();
      return { status: 409, message: 'An appeal has already been submitted for this mark.' };
    }
    const [inserted] = await connection.execute(
      `INSERT INTO mark_appeals (mark_id, student_id, teacher_staff_id, reason, status)
       VALUES (?, ?, ?, ?, 'teacher_review')`,
      [markId, studentId, eligible.teacherStaffId, reason]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'mark_appeal_submitted', 'mark_appeal', ?, JSON_OBJECT('studentId', ?, 'markId', ?), ?)`,
      [actorUserId, String(inserted.insertId), studentId, markId, ipAddress]
    );
    await connection.commit();
    return { status: 201, id: inserted.insertId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
}

export async function getPublicAppealWindows(_req, res, next) {
  try {
    const [windows] = await pool.execute(
      `SELECT w.id, ex.id AS examinationId, ex.name AS examination,
              t.name AS termName, ay.name AS academicYear,
              w.opens_at AS opensAt, w.closes_at AS closesAt,
              CASE WHEN NOW() < w.opens_at THEN 'upcoming'
                   WHEN NOW() <= w.closes_at THEN 'open'
                   ELSE 'closed' END AS status
         FROM mark_appeal_windows w
         INNER JOIN examinations ex ON ex.id = w.examination_id
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
        ORDER BY w.opens_at DESC, ex.name`
    );
    return res.json({ windows });
  } catch (error) { return next(error); }
}

export async function getPublicAppealOptions(req, res, next) {
  try {
    const student = await verifyStudentCode(req.body?.code, req.body?.pin);
    if (!student) return res.status(401).json(invalidCredentials);
    return res.json({ marks: await eligibleMarks(student.id) });
  } catch (error) { return next(error); }
}

export async function submitPublicAppeal(req, res, next) {
  try {
    const student = await verifyStudentCode(req.body?.code, req.body?.pin);
    if (!student) return res.status(401).json(invalidCredentials);
    const markId = Number(req.body?.markId);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!Number.isInteger(markId) || markId <= 0 || reason.length < 10 || reason.length > 2000) {
      return res.status(400).json({ message: 'Select a mark and explain the issue in 10 to 2,000 characters.' });
    }
    const result = await createAppeal(student.id, markId, reason, null, req.ip);
    if (result.status !== 201) return res.status(result.status).json({ message: result.message });
    return res.status(201).json({ message: 'Your appeal was sent to the subject teacher for review.' });
  } catch (error) { return next(error); }
}

export async function getOwnAppealOptions(req, res, next) {
  try {
    const student = await linkedStudent(req.auth.userId);
    if (!student) return res.status(404).json({ message: 'This student account is not linked to a student record.' });
    return res.json({ marks: await eligibleMarks(student.id) });
  } catch (error) { return next(error); }
}

export async function submitOwnAppeal(req, res, next) {
  try {
    const student = await linkedStudent(req.auth.userId);
    if (!student) return res.status(404).json({ message: 'This student account is not linked to a student record.' });
    const markId = Number(req.body?.markId);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!Number.isInteger(markId) || markId <= 0 || reason.length < 10 || reason.length > 2000) {
      return res.status(400).json({ message: 'Select a mark and explain the issue in 10 to 2,000 characters.' });
    }
    const result = await createAppeal(student.id, markId, reason, req.auth.userId, req.ip);
    if (result.status !== 201) return res.status(result.status).json({ message: result.message });
    return res.status(201).json({ message: 'Your appeal was sent to the subject teacher for review.' });
  } catch (error) { return next(error); }
}

export async function getAppealWindowConfiguration(_req, res, next) {
  try {
    const [examinations] = await pool.execute(
      `SELECT ex.id AS examinationId, ex.name AS examination, t.name AS termName,
              ay.name AS academicYear, w.id AS windowId,
              w.opens_at AS opensAt, w.closes_at AS closesAt
         FROM examinations ex
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
         LEFT JOIN mark_appeal_windows w ON w.examination_id = ex.id
        WHERE EXISTS (SELECT 1 FROM exam_subjects es WHERE es.examination_id = ex.id)
        ORDER BY ay.start_date DESC, t.start_date DESC, ex.start_date DESC, ex.name`
    );
    return res.json({ examinations });
  } catch (error) { return next(error); }
}

export async function saveAppealWindow(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const examinationId = Number(req.params.examinationId);
    const opensAt = parseLocalDateTime(req.body?.opensAt);
    const closesAt = parseLocalDateTime(req.body?.closesAt);
    if (!Number.isInteger(examinationId) || examinationId <= 0 || !opensAt || !closesAt || closesAt <= opensAt) {
      return res.status(400).json({ message: 'Choose an examination and a closing time after the opening time.' });
    }
    await connection.beginTransaction();
    const [[examination]] = await connection.execute('SELECT id FROM examinations WHERE id = ? FOR UPDATE', [examinationId]);
    if (!examination) { await connection.rollback(); return res.status(404).json({ message: 'Examination not found.' }); }
    await connection.execute(
      `INSERT INTO mark_appeal_windows (examination_id, opens_at, closes_at, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE opens_at = VALUES(opens_at), closes_at = VALUES(closes_at), updated_by = VALUES(updated_by)`,
      [examinationId, opensAt, closesAt, req.auth.userId, req.auth.userId]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'mark_appeal_window_configured', 'examination', ?, JSON_OBJECT('opensAt', ?, 'closesAt', ?), ?)`,
      [req.auth.userId, String(examinationId), opensAt, closesAt, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Appeal period saved.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function listMarkAppeals(req, res, next) {
  try {
    const isAdmin = req.auth.roles.some((role) => ['super_admin', 'school_admin', 'head_teacher'].includes(role));
    const [appeals] = await pool.execute(
      `SELECT ma.id, ma.status, ma.reason, ma.teacher_response AS teacherResponse,
              ma.decision_note AS decisionNote, ma.created_at AS submittedAt,
              ma.teacher_responded_at AS teacherRespondedAt, ma.decided_at AS decidedAt,
              s.id AS studentId, CONCAT(s.first_name, ' ', s.last_name) AS studentName,
              s.smds_code AS studentCode, ex.name AS examination, t.name AS termName,
              ay.name AS academicYear, sub.name AS subject, m.score, es.max_marks AS maxMarks,
              c.name AS className, st.user_id AS assignedTeacherUserId,
              tu.full_name AS assignedTeacher
         FROM mark_appeals ma
         INNER JOIN marks m ON m.id = ma.mark_id
         INNER JOIN students s ON s.id = ma.student_id
         INNER JOIN exam_subjects es ON es.id = m.exam_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
         INNER JOIN staff st ON st.id = ma.teacher_staff_id
         LEFT JOIN users tu ON tu.id = st.user_id
        WHERE (? = TRUE OR (ma.teacher_staff_id IN (SELECT id FROM staff WHERE user_id = ?) AND ma.status = 'teacher_review'))
        ORDER BY FIELD(ma.status, 'teacher_review','admin_review','approved','rejected'), ma.created_at DESC
        LIMIT 300`,
      [isAdmin, req.auth.userId]
    );
    return res.json({ appeals });
  } catch (error) { return next(error); }
}

export async function respondToMarkAppeal(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const appealId = Number(req.params.id);
    const response = typeof req.body?.response === 'string' ? req.body.response.trim() : '';
    if (!Number.isInteger(appealId) || appealId <= 0 || response.length < 5 || response.length > 2000) {
      return res.status(400).json({ message: 'Write a response of 5 to 2,000 characters.' });
    }
    await connection.beginTransaction();
    const [[appeal]] = await connection.execute(
      `SELECT ma.id, ma.status FROM mark_appeals ma
         INNER JOIN staff st ON st.id = ma.teacher_staff_id
        WHERE ma.id = ? AND st.user_id = ? FOR UPDATE`,
      [appealId, req.auth.userId]
    );
    if (!appeal) { await connection.rollback(); return res.status(404).json({ message: 'Appeal not found for your assigned subjects.' }); }
    if (appeal.status !== 'teacher_review') { await connection.rollback(); return res.status(409).json({ message: 'This appeal is no longer awaiting a teacher response.' }); }
    await connection.execute(
      `UPDATE mark_appeals SET teacher_response = ?, teacher_responded_by = ?,
              teacher_responded_at = NOW(), status = 'admin_review'
        WHERE id = ?`,
      [response, req.auth.userId, appealId]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'mark_appeal_teacher_responded', 'mark_appeal', ?, JSON_OBJECT('status', 'admin_review'), ?)`,
      [req.auth.userId, String(appealId), req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Teacher response submitted for the final decision.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function decideMarkAppeal(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const appealId = Number(req.params.id);
    const decision = req.body?.decision;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    if (!Number.isInteger(appealId) || appealId <= 0 || !['approved', 'rejected'].includes(decision) || note.length < 5 || note.length > 2000) {
      return res.status(400).json({ message: 'Choose approve or reject and provide a decision note.' });
    }
    await connection.beginTransaction();
    const [[appeal]] = await connection.execute('SELECT id, status FROM mark_appeals WHERE id = ? FOR UPDATE', [appealId]);
    if (!appeal) { await connection.rollback(); return res.status(404).json({ message: 'Appeal not found.' }); }
    if (appeal.status !== 'admin_review') { await connection.rollback(); return res.status(409).json({ message: 'The teacher must respond before the final decision.' }); }
    await connection.execute(
      `UPDATE mark_appeals SET status = ?, decision_note = ?, decided_by = ?, decided_at = NOW() WHERE id = ?`,
      [decision, note, req.auth.userId, appealId]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'mark_appeal_decided', 'mark_appeal', ?, JSON_OBJECT('decision', ?, 'note', ?), ?)`,
      [req.auth.userId, String(appealId), decision, note, req.ip]
    );
    await connection.commit();
    return res.json({ message: `Appeal ${decision}.` });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}
