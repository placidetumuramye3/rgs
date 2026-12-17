import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const invalidCredentials = { message: 'The student code is incorrect.' };

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function verifyStudentCode(code, pin) {
  if (typeof code !== 'string' || typeof pin !== 'string' || !/^SMDS-\d{4}-[A-Z0-9]{1,10}-\d{4,}$/.test(code) || !/^\d{6}$/.test(pin)) return null;
  const [rows] = await pool.execute(
    `SELECT id, smds_code, result_pin_hash, first_name, last_name
       FROM students WHERE smds_code = ? LIMIT 1`,
    [code.toUpperCase()]
  );
  const student = rows[0];
  if (!student?.result_pin_hash || !(await bcrypt.compare(pin, student.result_pin_hash))) return null;
  return student;
}

async function findStudentByCode(code) {
  if (typeof code !== 'string' || !/^SMDS-\d{4}-[A-Z0-9]{1,10}-\d{4,}$/.test(code)) return null;
  const [rows] = await pool.execute(
    `SELECT id, smds_code, first_name, last_name
       FROM students WHERE smds_code = ? LIMIT 1`,
    [code.toUpperCase()]
  );
  return rows[0] ?? null;
}

export async function getPublishedTermOptions(req, res, next) {
  try {
    const student = await findStudentByCode(req.body?.code);
    if (!student) return res.status(401).json(invalidCredentials);
    const [terms] = await pool.execute(
      `SELECT DISTINCT t.id AS termId, t.name AS termName, ay.id AS academicYearId, ay.name AS academicYear
         FROM student_enrollments e
         INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.status = 'published'
         INNER JOIN terms t ON t.id = p.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id AND ay.id = e.academic_year_id
        WHERE e.student_id = ?
        ORDER BY ay.start_date DESC, t.start_date DESC`,
      [student.id]
    );
    return res.json({ terms });
  } catch (error) { return next(error); }
}

export async function getStudentResults(req, res, next) {
  try {
    const student = await findStudentByCode(req.body?.code);
    if (!student) return res.status(401).json(invalidCredentials);
    const termId = Number(req.body?.termId);
    if (!Number.isInteger(termId) || termId <= 0) return res.status(400).json({ message: 'Select an academic term.' });
    const [rows] = await pool.execute(
      `SELECT e.id AS enrollmentId, e.class_id AS classId, c.name AS className,
              t.id AS termId, t.name AS termName, ay.id AS academicYearId, ay.name AS academicYear,
              ex.name AS examination, sub.name AS subjectName, es.max_marks AS maxMarks,
              m.score, m.remarks, gb.grade, gb.description AS gradeDescription,
              p.ranking_enabled AS rankingEnabled
         FROM student_enrollments e
         INNER JOIN classes c ON c.id = e.class_id
         INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.term_id = ? AND p.status = 'published'
         INNER JOIN terms t ON t.id = p.term_id AND t.academic_year_id = e.academic_year_id
         INNER JOIN academic_years ay ON ay.id = e.academic_year_id
         INNER JOIN examinations ex ON ex.term_id = t.id
         INNER JOIN exam_subjects es ON es.examination_id = ex.id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id AND cs.class_id = e.class_id AND cs.academic_year_id = e.academic_year_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
         INNER JOIN marks m ON m.exam_subject_id = es.id AND m.student_enrollment_id = e.id
         LEFT JOIN grading_bands gb ON gb.academic_year_id = ay.id
          AND (m.score / es.max_marks) * 100 BETWEEN gb.minimum_percent AND gb.maximum_percent
        WHERE e.student_id = ? AND e.status IN ('active','completed')
        ORDER BY ex.start_date, sub.name`,
      [termId, student.id]
    );
    if (!rows.length) return res.status(404).json({ message: 'No published results are available for that term.' });
    const results = rows.map((row) => ({
      examination: row.examination,
      subject: row.subjectName,
      score: Number(row.score),
      maxMarks: Number(row.maxMarks),
      percentage: Number(((Number(row.score) / Number(row.maxMarks)) * 100).toFixed(2)),
      grade: row.grade,
      gradeDescription: row.gradeDescription,
      remarks: row.remarks,
    }));
    return res.json({
      student: { fullName: `${student.first_name} ${student.last_name}`, code: student.smds_code },
      enrollment: { className: rows[0].className, academicYear: rows[0].academicYear, term: rows[0].termName },
      results,
      rankingEnabled: Boolean(rows[0].rankingEnabled),
    });
  } catch (error) { return next(error); }
}

export async function getGuardianChildResults(req, res, next) {
  try {
    const studentId = Number(req.params.studentId);
    const termId = Number(req.query.termId);
    if (![studentId, termId].every(Number.isInteger) || studentId <= 0 || termId <= 0) return res.status(400).json({ message: 'Select a linked student and term.' });
    const [children] = await pool.execute(
      `SELECT s.id, s.smds_code, s.first_name, s.last_name
         FROM guardians g
         INNER JOIN student_guardians sg ON sg.guardian_id = g.id
         INNER JOIN students s ON s.id = sg.student_id
        WHERE g.user_id = ? AND s.id = ? LIMIT 1`,
      [req.auth.userId, studentId]
    );
    if (!children.length) return res.status(404).json({ message: 'The student is not linked to this parent account.' });
    const [rows] = await pool.execute(
      `SELECT c.name AS className, t.name AS termName, ay.name AS academicYear,
              ex.name AS examination, sub.name AS subjectName, es.max_marks AS maxMarks,
              m.score, m.remarks, gb.grade, gb.description AS gradeDescription, p.ranking_enabled AS rankingEnabled
         FROM student_enrollments e
         INNER JOIN classes c ON c.id = e.class_id
         INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.term_id = ? AND p.status = 'published'
         INNER JOIN terms t ON t.id = p.term_id AND t.academic_year_id = e.academic_year_id
         INNER JOIN academic_years ay ON ay.id = e.academic_year_id
         INNER JOIN examinations ex ON ex.term_id = t.id
         INNER JOIN exam_subjects es ON es.examination_id = ex.id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id AND cs.class_id = e.class_id AND cs.academic_year_id = e.academic_year_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
         INNER JOIN marks m ON m.exam_subject_id = es.id AND m.student_enrollment_id = e.id
         LEFT JOIN grading_bands gb ON gb.academic_year_id = ay.id AND (m.score / es.max_marks) * 100 BETWEEN gb.minimum_percent AND gb.maximum_percent
        WHERE e.student_id = ? ORDER BY ex.start_date, sub.name`,
      [termId, studentId]
    );
    if (!rows.length) return res.status(404).json({ message: 'No published results are available for that term.' });
    return res.json({
      student: { fullName: `${children[0].first_name} ${children[0].last_name}`, code: children[0].smds_code },
      enrollment: { className: rows[0].className, academicYear: rows[0].academicYear, term: rows[0].termName },
      results: rows.map(row => ({ examination: row.examination, subject: row.subjectName, score: Number(row.score), maxMarks: Number(row.maxMarks), percentage: Number(((Number(row.score) / Number(row.maxMarks)) * 100).toFixed(2)), grade: row.grade, gradeDescription: row.gradeDescription, remarks: row.remarks })),
      rankingEnabled: Boolean(rows[0].rankingEnabled),
    });
  } catch (error) { return next(error); }
}

export async function getGuardianChildren(req, res, next) {
  try {
    const [children] = await pool.execute(
      `SELECT s.id, s.first_name AS firstName, s.last_name AS lastName, s.smds_code AS smdsCode
         FROM guardians g
         INNER JOIN student_guardians sg ON sg.guardian_id = g.id
         INNER JOIN students s ON s.id = sg.student_id
        WHERE g.user_id = ? ORDER BY s.last_name, s.first_name`,
      [req.auth.userId]
    );
    return res.json({ children });
  } catch (error) { return next(error); }
}

export async function getGuardianChildTerms(req, res, next) {
  try {
    const studentId = Number(req.params.studentId);
    if (!Number.isInteger(studentId) || studentId <= 0) return res.status(400).json({ message: 'Select a linked student.' });
    const [terms] = await pool.execute(
      `SELECT DISTINCT t.id AS termId, t.name AS termName, ay.id AS academicYearId, ay.name AS academicYear
         FROM guardians g
         INNER JOIN student_guardians sg ON sg.guardian_id = g.id
         INNER JOIN students s ON s.id = sg.student_id
         INNER JOIN student_enrollments e ON e.student_id = s.id
         INNER JOIN class_term_publications p ON p.class_id = e.class_id AND p.status = 'published'
         INNER JOIN terms t ON t.id = p.term_id AND t.academic_year_id = e.academic_year_id
         INNER JOIN academic_years ay ON ay.id = e.academic_year_id
        WHERE g.user_id = ? AND s.id = ? ORDER BY ay.start_date DESC, t.start_date DESC`,
      [req.auth.userId, studentId]
    );
    return res.json({ terms });
  } catch (error) { return next(error); }
}

export async function issueStudentCredentials(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const studentId = Number(req.params.studentId);
    const academicYearId = Number(req.body?.registrationYearId);
    const classId = Number(req.body?.admissionClassId);
    if (![studentId, academicYearId, classId].every(Number.isInteger) || studentId <= 0 || academicYearId <= 0 || classId <= 0) {
      return res.status(400).json({ message: 'Select the student, original registration year, and first admission class.' });
    }
    await connection.beginTransaction();
    const [students] = await connection.execute('SELECT id, smds_code FROM students WHERE id = ? FOR UPDATE', [studentId]);
    if (!students.length) { await connection.rollback(); return res.status(404).json({ message: 'Student not found.' }); }
    if (students[0].smds_code) { await connection.rollback(); return res.status(409).json({ message: 'This student already has a permanent SMDS code.' }); }
    const [context] = await connection.execute(
      `SELECT YEAR(ay.start_date) AS yearName, c.smds_code_segment AS classSegment
         FROM academic_years ay CROSS JOIN classes c
        WHERE ay.id = ? AND c.id = ? FOR UPDATE`,
      [academicYearId, classId]
    );
    if (!context.length || !/^\d{4}$/.test(String(context[0].yearName)) || !/^[A-Z0-9]{1,10}$/.test(context[0].classSegment || '')) {
      await connection.rollback();
      return res.status(400).json({ message: 'Configure a four-digit academic year and SMDS class segment before issuing credentials.' });
    }
    const year = String(context[0].yearName);
    const segment = context[0].classSegment;
    const [codes] = await connection.execute(
      'SELECT smds_code FROM students WHERE smds_code LIKE ? FOR UPDATE',
      [`SMDS-${year}-${segment}-%`]
    );
    const highest = codes.reduce((value, row) => Math.max(value, Number(row.smds_code.split('-').at(-1)) || 0), 0);
    const code = `SMDS-${year}-${segment}-${String(highest + 1).padStart(4, '0')}`;
    const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const pinHash = await bcrypt.hash(pin, 12);
    await connection.execute(
      `UPDATE students SET smds_code = ?, result_pin_hash = ?, registration_year_id = ?, admission_class_id = ? WHERE id = ?`,
      [code, pinHash, academicYearId, classId, studentId]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'student_result_credentials_issued', 'student', ?, JSON_OBJECT('smds_code', ?), ?)`,
      [req.auth.userId, String(studentId), code, req.ip]
    );
    await connection.commit();
    return res.status(201).json({ message: 'Student result credentials issued. Provide the PIN securely; it cannot be retrieved later.', code, pin });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function registerStudent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const body = req.body || {};
    const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
    const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
    const gender = body.gender;
    const admissionDate = body.admissionDate;
    const yearId = Number(body.academicYearId);
    const classId = Number(body.classId);
    if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80 || !['male','female','other'].includes(gender) || !validDate(admissionDate) || (body.dateOfBirth && !validDate(body.dateOfBirth)) || ![yearId,classId].every(Number.isInteger) || yearId <= 0 || classId <= 0) {
      return res.status(400).json({ message: 'Provide the student name, gender, admission date, academic year, and class.' });
    }
    await connection.beginTransaction();
    const [placement] = await connection.execute(
      `SELECT YEAR(ay.start_date) AS registrationYear, c.smds_code_segment AS classSegment
         FROM academic_years ay CROSS JOIN classes c WHERE ay.id = ? AND c.id = ? FOR UPDATE`,
      [yearId, classId]
    );
    if (!placement.length || !placement[0].classSegment || !/^\d{4}$/.test(String(placement[0].registrationYear))) {
      await connection.rollback();
      return res.status(400).json({ message: 'Configure the class SMDS segment and a valid academic year before registering students.' });
    }
    const year = String(placement[0].registrationYear);
    const segment = placement[0].classSegment;
    const admissionPrefix = `RGS-${year}-`;
    const [existingAdmissionNumbers] = await connection.execute(
      'SELECT admission_number AS admissionNumber FROM students WHERE admission_number LIKE ? FOR UPDATE',
      [`${admissionPrefix}%`]
    );
    const nextAdmissionSequence = existingAdmissionNumbers.reduce((maximum, row) => {
      const match = String(row.admissionNumber).match(new RegExp(`^RGS-${year}-(\\d+)$`));
      return match ? Math.max(maximum, Number(match[1]) || 0) : maximum;
    }, 0) + 1;
    const admissionNumber = `${admissionPrefix}${String(nextAdmissionSequence).padStart(4, '0')}`;
    const [existingCodes] = await connection.execute('SELECT smds_code FROM students WHERE smds_code LIKE ? FOR UPDATE', [`SMDS-${year}-${segment}-%`]);
    const nextNumber = existingCodes.reduce((maximum, row) => Math.max(maximum, Number(row.smds_code.split('-').at(-1)) || 0), 0) + 1;
    const smdsCode = `SMDS-${year}-${segment}-${String(nextNumber).padStart(4, '0')}`;
    const pin = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const pinHash = await bcrypt.hash(pin, 12);
    const [studentResult] = await connection.execute(
      `INSERT INTO students (admission_number, first_name, last_name, gender, date_of_birth, admission_date, status, smds_code, result_pin_hash, registration_year_id, admission_class_id)
       VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`,
      [admissionNumber, firstName, lastName, gender, body.dateOfBirth || null, admissionDate, smdsCode, pinHash, yearId, classId]
    );
    const studentId = studentResult.insertId;
    await connection.execute(
      `INSERT INTO student_enrollments (student_id, class_id, academic_year_id, enrolled_on, status)
       VALUES (?, ?, ?, ?, 'active')`,
      [studentId, classId, yearId, admissionDate]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'student_registered_with_result_credentials', 'student', ?, JSON_OBJECT('admission_number', ?, 'smds_code', ?), ?)`,
      [req.auth.userId, String(studentId), admissionNumber, smdsCode, req.ip]
    );
    await connection.commit();
    return res.status(201).json({ message: 'Student registered. Provide the admission number and result PIN securely; the PIN cannot be retrieved later.', studentId, admissionNumber, smdsCode, pin });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'A generated student identifier is already in use. Please submit again.' });
    return next(error);
  } finally { connection.release(); }
}

export async function saveGradingBands(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const yearId = Number(req.body?.academicYearId);
    const bands = Array.isArray(req.body?.bands) ? req.body.bands : [];
    const sorted = [...bands].sort((a, b) => Number(a.minimumPercent) - Number(b.minimumPercent));
    if (!Number.isInteger(yearId) || yearId <= 0 || !sorted.length || sorted.some((band) =>
      typeof band.grade !== 'string' || !band.grade.trim() || typeof band.description !== 'string' ||
      !Number.isFinite(Number(band.minimumPercent)) || !Number.isFinite(Number(band.maximumPercent)) ||
      Number(band.minimumPercent) < 0 || Number(band.maximumPercent) > 100 || Number(band.maximumPercent) < Number(band.minimumPercent)
    )) return res.status(400).json({ message: 'Provide valid grade labels, descriptions, and percentage ranges.' });
    if (Number(sorted[0].minimumPercent) !== 0 || Number(sorted.at(-1).maximumPercent) !== 100 || sorted.some((band, index) => index > 0 && Math.round(Number(band.minimumPercent) * 100) !== Math.round(Number(sorted[index - 1].maximumPercent) * 100) + 1)) {
      return res.status(400).json({ message: 'Grade bands must cover 0–100 in adjacent hundredth-percent ranges without gaps or overlap.' });
    }
    await connection.beginTransaction();
    await connection.execute('DELETE FROM grading_bands WHERE academic_year_id = ?', [yearId]);
    for (const [index, band] of sorted.entries()) {
      await connection.execute(
        `INSERT INTO grading_bands (academic_year_id, grade, description, minimum_percent, maximum_percent, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [yearId, band.grade.trim().slice(0, 20), band.description.trim().slice(0, 255), Number(band.minimumPercent), Number(band.maximumPercent), index]
      );
    }
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'grading_bands_configured', 'academic_year', ?, JSON_OBJECT('bands', ?), ?)`,
      [req.auth.userId, String(yearId), sorted.length, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Grading bands saved.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function setClassCodeSegment(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const classId = Number(req.params.classId);
    const segment = typeof req.body?.segment === 'string' ? req.body.segment.trim().toUpperCase() : '';
    if (!Number.isInteger(classId) || classId <= 0 || !/^[A-Z0-9]{1,10}$/.test(segment)) return res.status(400).json({ message: 'Use a unique 1–10 character A–Z or number class segment.' });
    await connection.beginTransaction();
    const [[schoolClass]] = await connection.execute('SELECT id FROM classes WHERE id = ? FOR UPDATE', [classId]);
    if (!schoolClass) { await connection.rollback(); return res.status(404).json({ message: 'Class not found.' }); }
    const [[issued]] = await connection.execute('SELECT COUNT(*) AS total FROM students WHERE admission_class_id = ?', [classId]);
    if (Number(issued.total)) { await connection.rollback(); return res.status(409).json({ message: 'This class segment is locked because permanent student codes already use it.' }); }
    await connection.execute('UPDATE classes SET smds_code_segment = ? WHERE id = ?', [segment, classId]);
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'smds_class_segment_configured', 'class', ?, JSON_OBJECT('segment', ?), ?)`,
      [req.auth.userId, String(classId), segment, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'SMDS class segment saved.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function getResultsConfiguration(req, res, next) {
  try {
    const [classes] = await pool.execute('SELECT id, name, smds_code_segment AS smdsCodeSegment FROM classes ORDER BY name');
    const [academicYears] = await pool.execute('SELECT id, name, start_date AS startDate, is_current AS isCurrent FROM academic_years ORDER BY start_date DESC');
    const [examSubjects] = await pool.execute(
      `SELECT es.id, ex.name AS examination, t.name AS termName, ay.name AS academicYear,
              c.name AS className, sub.name AS subjectName
         FROM exam_subjects es
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
        ORDER BY ay.start_date DESC, t.start_date DESC, c.name, sub.name`
    );
    const [guardians] = await pool.execute('SELECT id, full_name AS fullName, user_id AS userId FROM guardians ORDER BY full_name');
    const [parentUsers] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.email FROM users u
         INNER JOIN user_roles ur ON ur.user_id = u.id
         INNER JOIN roles r ON r.id = ur.role_id
        WHERE r.name = 'parent' AND u.is_active = TRUE ORDER BY u.full_name`
    );
    return res.json({ classes, academicYears, examSubjects, guardians, parentUsers });
  } catch (error) { return next(error); }
}

export async function linkGuardianAccount(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const guardianId = Number(req.params.guardianId);
    const userId = req.body?.userId === null ? null : Number(req.body?.userId);
    if (!Number.isInteger(guardianId) || guardianId <= 0 || (userId !== null && (!Number.isInteger(userId) || userId <= 0))) return res.status(400).json({ message: 'Select a valid guardian and parent account.' });
    await connection.beginTransaction();
    const [[guardian]] = await connection.execute('SELECT id FROM guardians WHERE id = ? FOR UPDATE', [guardianId]);
    if (!guardian) { await connection.rollback(); return res.status(404).json({ message: 'Guardian record not found.' }); }
    if (userId !== null) {
      const [[parent]] = await connection.execute(
        `SELECT u.id FROM users u INNER JOIN user_roles ur ON ur.user_id = u.id INNER JOIN roles r ON r.id = ur.role_id
          WHERE u.id = ? AND r.name = 'parent' AND u.is_active = TRUE LIMIT 1`, [userId]
      );
      if (!parent) { await connection.rollback(); return res.status(400).json({ message: 'The selected account must be active and assigned the parent role.' }); }
    }
    await connection.execute('UPDATE guardians SET user_id = ? WHERE id = ?', [userId, guardianId]);
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'guardian_account_linked', 'guardian', ?, JSON_OBJECT('parentUserId', ?), ?)`,
      [req.auth.userId, String(guardianId), userId, req.ip]
    );
    await connection.commit();
    return res.json({ message: userId === null ? 'Parent account unlinked.' : 'Parent account linked.' });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That parent account is already linked to another guardian.' });
    return next(error);
  } finally { connection.release(); }
}

export async function setExamComponents(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const examSubjectId = Number(req.params.examSubjectId);
    const components = Array.isArray(req.body?.components) ? req.body.components : [];
    const weightTotal = components.reduce((total, item) => total + Number(item.weightPercent), 0);
    if (!Number.isInteger(examSubjectId) || examSubjectId <= 0 || !components.length || components.length > 12 ||
      components.some((item) => typeof item.name !== 'string' || !item.name.trim() || !Number.isFinite(Number(item.maxMarks)) || Number(item.maxMarks) <= 0 || !Number.isFinite(Number(item.weightPercent)) || Number(item.weightPercent) <= 0) ||
      Math.abs(weightTotal - 100) > 0.01) return res.status(400).json({ message: 'Configure 1–12 named assessment components with positive maximum marks and weights totaling 100%.' });
    await connection.beginTransaction();
    const [[paper]] = await connection.execute('SELECT id FROM exam_subjects WHERE id = ? FOR UPDATE', [examSubjectId]);
    if (!paper) { await connection.rollback(); return res.status(404).json({ message: 'Examination subject not found.' }); }
    const [[submission]] = await connection.execute('SELECT status FROM mark_submissions WHERE exam_subject_id = ? FOR UPDATE', [examSubjectId]);
    if (submission && submission.status !== 'draft') { await connection.rollback(); return res.status(409).json({ message: 'Assessment rules cannot be changed after a mark sheet is submitted.' }); }
    const [[marks]] = await connection.execute('SELECT COUNT(*) AS total FROM marks WHERE exam_subject_id = ?', [examSubjectId]);
    if (Number(marks.total)) { await connection.rollback(); return res.status(409).json({ message: 'Assessment rules cannot be replaced after marks have been entered.' }); }
    await connection.execute('DELETE FROM exam_subject_components WHERE exam_subject_id = ?', [examSubjectId]);
    for (const [index, item] of components.entries()) await connection.execute(
      `INSERT INTO exam_subject_components (exam_subject_id, name, max_marks, weight_percent, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [examSubjectId, item.name.trim().slice(0, 100), Number(item.maxMarks), Number(item.weightPercent), index]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'assessment_rules_configured', 'exam_subject', ?, JSON_OBJECT('components', ?), ?)`,
      [req.auth.userId, String(examSubjectId), components.length, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Assessment components saved.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function listMarkSubmissions(req, res, next) {
  try {
    const [submissions] = await pool.execute(
      `SELECT ms.id, ms.status, ms.submitted_at AS submittedAt, ms.reviewed_at AS reviewedAt,
              ms.review_note AS reviewNote, u.full_name AS teacher,
              c.id AS classId, c.name AS className, sub.name AS subjectName,
              ex.name AS examination, ex.term_id AS termId, t.name AS termName, ay.name AS academicYear,
              (SELECT COUNT(*) FROM marks m WHERE m.exam_subject_id = es.id) AS markedStudents,
              (SELECT COUNT(*) FROM student_enrollments e WHERE e.class_id = c.id AND e.academic_year_id = cs.academic_year_id AND e.status = 'active') AS enrolledStudents
         FROM mark_submissions ms
         INNER JOIN exam_subjects es ON es.id = ms.exam_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
         INNER JOIN staff st ON st.id = ms.teacher_staff_id
         INNER JOIN users u ON u.id = st.user_id
        ORDER BY FIELD(ms.status,'submitted','rejected','approved','published','draft'), ms.submitted_at DESC
        LIMIT 300`
    );
    return res.json({ submissions });
  } catch (error) { return next(error); }
}

export async function reviewMarkSubmission(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const submissionId = Number(req.params.id);
    const status = req.body?.status;
    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 1000) : '';
    if (!Number.isInteger(submissionId) || submissionId <= 0 || !['approved','rejected'].includes(status) || (status === 'rejected' && !note)) {
      return res.status(400).json({ message: 'Choose approve or reject; a rejection requires a reason.' });
    }
    await connection.beginTransaction();
    const [rows] = await connection.execute('SELECT id, status, exam_subject_id FROM mark_submissions WHERE id = ? FOR UPDATE', [submissionId]);
    if (!rows.length) { await connection.rollback(); return res.status(404).json({ message: 'Mark submission not found.' }); }
    if (!['submitted','rejected'].includes(rows[0].status)) { await connection.rollback(); return res.status(409).json({ message: 'Only submitted or returned mark sheets can be reviewed.' }); }
    await connection.execute(
      `UPDATE mark_submissions SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_note = ? WHERE id = ?`,
      [status, req.auth.userId, note || null, submissionId]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, 'mark_submission', ?, JSON_OBJECT('reason', ?), ?)`,
      [req.auth.userId, status === 'approved' ? 'marks_approved' : 'marks_rejected', String(submissionId), note || null, req.ip]
    );
    await connection.commit();
    return res.json({ message: status === 'approved' ? 'Marks approved.' : 'Marks returned to the teacher.', status });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function reopenPublishedCorrection(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const submissionId = Number(req.params.id);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 1000) : '';
    if (!Number.isInteger(submissionId) || submissionId <= 0 || !reason) return res.status(400).json({ message: 'Provide a correction reason.' });
    await connection.beginTransaction();
    const [[submission]] = await connection.execute(
      `SELECT ms.status, es.examination_id, cs.class_id, ex.term_id
         FROM mark_submissions ms
         INNER JOIN exam_subjects es ON es.id = ms.exam_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
        WHERE ms.id = ? FOR UPDATE`,
      [submissionId]
    );
    if (!submission) { await connection.rollback(); return res.status(404).json({ message: 'Mark submission not found.' }); }
    if (submission.status !== 'published') { await connection.rollback(); return res.status(409).json({ message: 'Only published marks can be reopened for correction.' }); }
    await connection.execute(
      `UPDATE class_term_publications SET status = 'unpublished', published_by = NULL, published_at = NULL
        WHERE class_id = ? AND term_id = ?`,
      [submission.class_id, submission.term_id]
    );
    await connection.execute(
      `UPDATE mark_submissions ms
         INNER JOIN exam_subjects es ON es.id = ms.exam_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
          SET ms.status = IF(ms.id = ?, 'rejected', 'approved'),
              ms.reviewed_by = ?, ms.reviewed_at = NOW(),
              ms.review_note = IF(ms.id = ?, ?, 'Approved marks retained during authorized correction')
        WHERE cs.class_id = ? AND ex.term_id = ? AND ms.status = 'published'`,
      [submissionId, req.auth.userId, submissionId, reason, submission.class_id, submission.term_id]
    );
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'published_results_correction_opened', 'mark_submission', ?, JSON_OBJECT('reason', ?), ?)`,
      [req.auth.userId, String(submissionId), reason, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Published results are hidden while the correction is reviewed.' });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

export async function publishClassTermResults(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const classId = Number(req.body?.classId);
    const termId = Number(req.body?.termId);
    if (![classId, termId].every(Number.isInteger) || classId <= 0 || termId <= 0) return res.status(400).json({ message: 'Select a class and term.' });
    await connection.beginTransaction();
    const [papers] = await connection.execute(
      `SELECT es.id AS examSubjectId, cs.academic_year_id AS academicYearId
         FROM exam_subjects es
         INNER JOIN examinations ex ON ex.id = es.examination_id AND ex.term_id = ?
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id AND cs.class_id = ?
         INNER JOIN terms t ON t.id = ex.term_id AND t.academic_year_id = cs.academic_year_id
        FOR UPDATE`,
      [termId, classId]
    );
    if (!papers.length) { await connection.rollback(); return res.status(400).json({ message: 'No examination subjects are configured for this class and term.' }); }
    for (const paper of papers) {
      const [[submission]] = await connection.execute('SELECT status FROM mark_submissions WHERE exam_subject_id = ? FOR UPDATE', [paper.examSubjectId]);
      if (submission?.status !== 'approved') { await connection.rollback(); return res.status(409).json({ message: 'Every examination subject must be approved before results can be published.' }); }
      const [[enrolled]] = await connection.execute("SELECT COUNT(*) AS total FROM student_enrollments WHERE class_id = ? AND academic_year_id = ? AND status = 'active'", [classId, paper.academicYearId]);
      const [[marked]] = await connection.execute(
        `SELECT COUNT(*) AS total FROM marks m
         INNER JOIN student_enrollments e ON e.id = m.student_enrollment_id
        WHERE m.exam_subject_id = ? AND e.class_id = ? AND e.academic_year_id = ? AND e.status = 'active'`,
        [paper.examSubjectId, classId, paper.academicYearId]
      );
      if (!Number(enrolled.total) || Number(marked.total) !== Number(enrolled.total)) { await connection.rollback(); return res.status(409).json({ message: 'Results are incomplete: each active student must have a mark in every examination subject.' }); }
      const [[componentSummary]] = await connection.execute(
        'SELECT COUNT(*) AS total, COALESCE(SUM(weight_percent), 0) AS weightTotal FROM exam_subject_components WHERE exam_subject_id = ?',
        [paper.examSubjectId]
      );
      if (!Number(componentSummary.total) || Math.abs(Number(componentSummary.weightTotal) - 100) > 0.01) { await connection.rollback(); return res.status(409).json({ message: 'Configure assessment components totaling 100% before publishing.' }); }
      const [[componentScoreCount]] = await connection.execute(
        `SELECT COUNT(*) AS total FROM component_marks cm
         INNER JOIN exam_subject_components ec ON ec.id = cm.component_id
         INNER JOIN student_enrollments e ON e.id = cm.student_enrollment_id AND e.class_id = ? AND e.academic_year_id = ? AND e.status = 'active'
         WHERE ec.exam_subject_id = ?`,
        [classId, paper.academicYearId, paper.examSubjectId]
      );
      if (Number(componentScoreCount.total) !== Number(enrolled.total) * Number(componentSummary.total)) { await connection.rollback(); return res.status(409).json({ message: 'Assessment component marks are incomplete for this class.' }); }
      const [[bandSummary]] = await connection.execute(
        'SELECT COUNT(*) AS total, MIN(minimum_percent) AS minimum, MAX(maximum_percent) AS maximum FROM grading_bands WHERE academic_year_id = ?',
        [paper.academicYearId]
      );
      if (!Number(bandSummary.total) || Number(bandSummary.minimum) !== 0 || Number(bandSummary.maximum) !== 100) { await connection.rollback(); return res.status(409).json({ message: 'Configure the academic year grading bands from 0 to 100 before publishing.' }); }
    }
    await connection.execute(
      `INSERT INTO class_term_publications (class_id, term_id, status, published_by, published_at)
       VALUES (?, ?, 'published', ?, NOW())
       ON DUPLICATE KEY UPDATE status = 'published', published_by = VALUES(published_by), published_at = VALUES(published_at)`,
      [classId, termId, req.auth.userId]
    );
    for (const paper of papers) await connection.execute("UPDATE mark_submissions SET status = 'published' WHERE exam_subject_id = ?", [paper.examSubjectId]);
    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
       VALUES (?, 'results_published', 'class_term', ?, JSON_OBJECT('examSubjects', ?), ?)`,
      [req.auth.userId, `${classId}:${termId}`, papers.length, req.ip]
    );
    await connection.commit();
    return res.json({ message: 'Class results published.', examSubjects: papers.length });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}
