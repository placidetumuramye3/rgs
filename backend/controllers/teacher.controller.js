import { pool } from '../config/db.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function findStaffIdForUser(userId) {
  const [rows] = await pool.execute(
    'SELECT id FROM staff WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows.length ? rows[0].id : null;
}

async function getStaffProfile(userId) {
  const [rows] = await pool.execute(
    `SELECT s.id, s.employee_number, s.job_title, s.status, s.hire_date,
            d.name AS department, u.full_name, u.email, u.phone
       FROM staff s
       LEFT JOIN departments d ON d.id = s.department_id
       INNER JOIN users u ON u.id = s.user_id
      WHERE s.user_id = ?
      LIMIT 1`,
    [userId]
  );
  return rows.length ? rows[0] : null;
}

async function getTeacherClasses(staffId) {
  // Classes + subjects assigned to this teacher in the current academic year.
  const [rows] = await pool.execute(
    `SELECT cs.id AS classSubjectId,
            c.id AS classId, c.name AS className, c.level AS classLevel,
            sub.id AS subjectId, sub.name AS subjectName, sub.subject_code AS subjectCode,
            ay.id AS academicYearId, ay.name AS academicYearName, ay.is_current AS isCurrentYear
       FROM class_subjects cs
       INNER JOIN classes c ON c.id = cs.class_id
       INNER JOIN subjects sub ON sub.id = cs.subject_id
       INNER JOIN academic_years ay ON ay.id = cs.academic_year_id
      WHERE cs.teacher_staff_id = ?
      ORDER BY ay.is_current DESC, c.name, sub.name`,
    [staffId]
  );
  return rows;
}

function countBy(list, key) {
  const counts = {};
  for (const item of list) counts[item[key]] = (counts[item[key]] || 0) + 1;
  return counts;
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export async function getTeacherOverview(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) {
      return res.json({ profile: null, classes: [], todaySchedule: [], upcoming: [], stats: { classes: 0, subjects: 0, students: 0, pendingMarks: 0 } });
    }

    const classes = await getTeacherClasses(staff.id);
    const currentYearClasses = classes.filter((c) => c.isCurrentYear);
    const classSubjectIds = currentYearClasses.map((c) => c.classSubjectId);

    let studentCount = 0;
    let pendingMarks = 0;
    if (classSubjectIds.length) {
      const placeholders = classSubjectIds.map(() => '?').join(',');
      const [[enrolled]] = await pool.execute(
        `SELECT COUNT(DISTINCT e.student_id) AS total
           FROM student_enrollments e
          WHERE e.class_id IN (SELECT DISTINCT class_id FROM class_subjects WHERE id IN (${placeholders}))
            AND e.status = 'active'`,
        classSubjectIds
      );
      studentCount = Number(enrolled.total);

      const [openMarkRows] = await pool.execute(
        `SELECT COUNT(*) AS total
           FROM exam_subjects es
          WHERE es.class_subject_id IN (${placeholders})
            AND NOT EXISTS (
              SELECT 1 FROM marks m WHERE m.exam_subject_id = es.id
            )`,
        classSubjectIds
      );
      pendingMarks = Number(openMarkRows.total);
    }

    // Today's teaching schedule: attendance sessions scheduled for today
    // for the classes this teacher owns, plus published school events today.
    const today = new Date().toISOString().slice(0, 10);
    let todaySchedule = [];
    if (classSubjectIds.length) {
      const [scheduleRows] = await pool.execute(
        `SELECT DISTINCT c.name AS className, sub.name AS subjectName
           FROM class_subjects cs
           INNER JOIN classes c ON c.id = cs.class_id
           INNER JOIN subjects sub ON sub.id = cs.subject_id
          WHERE cs.id IN (${classSubjectIds.map(() => '?').join(',')})`,
        classSubjectIds
      );
      todaySchedule = scheduleRows.slice(0, 6);
    }

    const [upcomingEvents] = await pool.execute(
      `SELECT id, title, venue, starts_at AS startsAt
         FROM events
        WHERE status = 'scheduled'
          AND starts_at >= CURRENT_TIMESTAMP
        ORDER BY starts_at
        LIMIT 6`
    );

    return res.json({
      profile: {
        fullName: staff.full_name,
        email: staff.email,
        employeeNumber: staff.employee_number,
        jobTitle: staff.job_title,
        department: staff.department,
        status: staff.status
      },
      stats: {
        classes: new Set(currentYearClasses.map((c) => c.classId)).size,
        subjects: new Set(currentYearClasses.map((c) => c.subjectId)).size,
        students: studentCount,
        pendingMarks
      },
      myClasses: currentYearClasses.map((c) => ({
        classSubjectId: c.classSubjectId,
        className: c.className,
        classLevel: c.classLevel,
        subjectName: c.subjectName,
        subjectCode: c.subjectCode,
        academicYear: c.academicYearName
      })),
      todaySchedule,
      upcoming: upcomingEvents
    });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// My classes
// ---------------------------------------------------------------------------

export async function getMyClasses(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.json({ classes: [] });
    const classes = await getTeacherClasses(staff.id);
    return res.json({ classes });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Attendance — view roster and record attendance for own classes
// ---------------------------------------------------------------------------

export async function getAttendanceForClass(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const classSubjectId = Number(req.query.classSubjectId);
    if (!Number.isInteger(classSubjectId) || classSubjectId <= 0) {
      return res.status(400).json({ message: 'Select a valid class and subject.' });
    }

    const [ownership] = await pool.execute(
      `SELECT cs.class_id, c.name AS className, sub.name AS subjectName, ay.name AS yearName, ay.is_current
         FROM class_subjects cs
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
         INNER JOIN academic_years ay ON ay.id = cs.academic_year_id
        WHERE cs.id = ? AND cs.teacher_staff_id = ?
        LIMIT 1`,
      [classSubjectId, staff.id]
    );
    if (!ownership.length) {
      return res.status(403).json({ message: 'This class is not assigned to you.' });
    }

    const [roster] = await pool.execute(
      `SELECT s.id, s.admission_number, s.first_name, s.last_name, s.gender
         FROM student_enrollments e
         INNER JOIN students s ON s.id = e.student_id
        WHERE e.class_id = ? AND e.status = 'active'
        ORDER BY s.last_name, s.first_name`,
      [ownership[0].class_id]
    );

    // Existing sessions for this class (last 30)
    const [sessions] = await pool.execute(
      `SELECT id, session_date AS sessionDate, session_name AS sessionName, recorded_by
         FROM attendance_sessions
        WHERE class_id = ?
        ORDER BY session_date DESC, session_name
        LIMIT 30`,
      [ownership[0].class_id]
    );

    const sessionIds = sessions.map((s) => s.id);
    let records = [];
    if (sessionIds.length) {
      const [recordRows] = await pool.execute(
        `SELECT ar.session_id AS sessionId, ar.student_id AS studentId, ar.status, ar.note
           FROM attendance_records ar
          WHERE ar.session_id IN (${sessionIds.map(() => '?').join(',')})`,
        sessionIds
      );
      records = recordRows;
    }

    return res.json({
      classSubject: {
        id: ownership[0].class_id,
        className: ownership[0].className,
        subjectName: ownership[0].subjectName,
        yearName: ownership[0].yearName
      },
      roster: roster.map((r) => ({
        id: r.id,
        admissionNumber: r.admission_number,
        fullName: `${r.first_name} ${r.last_name}`,
        gender: r.gender
      })),
      sessions,
      records
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveAttendance(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const body = req.body || {};
    const classSubjectId = Number(body.classSubjectId);
    const sessionDate = typeof body.date === 'string' ? body.date : '';
    const sessionName = typeof body.sessionName === 'string' && body.sessionName.trim() ? body.sessionName.trim().slice(0, 40) : 'Morning';
    const entries = Array.isArray(body.entries) ? body.entries : [];

    if (!Number.isInteger(classSubjectId) || classSubjectId <= 0) {
      return res.status(400).json({ message: 'Select a valid class and subject.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      return res.status(400).json({ message: 'Provide the attendance date as YYYY-MM-DD.' });
    }
    if (!entries.length) {
      return res.status(400).json({ message: 'Mark at least one student.' });
    }
    const validStatuses = ['present', 'absent', 'late', 'excused'];
    for (const entry of entries) {
      if (!Number.isInteger(Number(entry.studentId)) || !validStatuses.includes(entry.status)) {
        return res.status(400).json({ message: 'Each entry needs a student and a status (present, absent, late, excused).' });
      }
    }

    // Ownership check
    const [ownership] = await pool.execute(
      `SELECT cs.class_id, ay.id AS yearId
         FROM class_subjects cs
         INNER JOIN academic_years ay ON ay.id = cs.academic_year_id
        WHERE cs.id = ? AND cs.teacher_staff_id = ?
        LIMIT 1`,
      [classSubjectId, staff.id]
    );
    if (!ownership.length) {
      return res.status(403).json({ message: 'This class is not assigned to you.' });
    }
    const { class_id: classId, yearId } = ownership[0];

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      // Find or create the session
      const [existingSession] = await connection.execute(
        `SELECT id FROM attendance_sessions WHERE class_id = ? AND session_date = ? AND session_name = ? LIMIT 1`,
        [classId, sessionDate, sessionName]
      );
      let sessionId;
      if (existingSession.length) {
        sessionId = existingSession[0].id;
      } else {
        const [created] = await connection.execute(
          `INSERT INTO attendance_sessions (class_id, academic_year_id, session_date, session_name, recorded_by)
           VALUES (?, ?, ?, ?, ?)`,
          [classId, yearId, sessionDate, sessionName, req.auth.userId]
        );
        sessionId = created.insertId;
      }

      // Upsert each record
      for (const entry of entries) {
        const studentId = Number(entry.studentId);
        const note = typeof entry.note === 'string' && entry.note.trim() ? entry.note.trim().slice(0, 500) : null;

        // Verify the student is enrolled in this class
        const [enrolled] = await connection.execute(
          `SELECT 1 FROM student_enrollments WHERE class_id = ? AND student_id = ? AND status = 'active' LIMIT 1`,
          [classId, studentId]
        );
        if (!enrolled.length) continue;

        await connection.execute(
          `INSERT INTO attendance_records (session_id, student_id, status, note)
           VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = VALUES(status), note = VALUES(note)`,
          [sessionId, studentId, entry.status, note]
        );
      }

      await connection.execute(
        `UPDATE attendance_sessions SET recorded_by = ? WHERE id = ?`,
        [req.auth.userId, sessionId]
      );
      await connection.execute(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
         VALUES (?, 'attendance_saved', 'attendance_session', ?, JSON_OBJECT('classId', ?, 'date', ?), ?)`,
        [req.auth.userId, String(sessionId), classId, sessionDate, req.ip]
      );

      await connection.commit();
      return res.json({ message: 'Attendance saved.', sessionId });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Examinations & marks
// ---------------------------------------------------------------------------

export async function getExaminations(req, res, next) {
  try {
    const [exams] = await pool.execute(
      `SELECT e.id, e.name, e.exam_type AS examType, e.start_date AS startDate, e.end_date AS endDate,
              t.name AS termName, ay.name AS yearName
         FROM examinations e
         INNER JOIN terms t ON t.id = e.term_id
         INNER JOIN academic_years ay ON ay.id = t.academic_year_id
        ORDER BY ay.is_current DESC, e.start_date DESC
        LIMIT 30`
    );
    return res.json({ examinations: exams });
  } catch (error) {
    return next(error);
  }
}

export async function getExamRoster(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const examinationId = Number(req.query.examinationId);
    const classSubjectId = Number(req.query.classSubjectId);
    if (!Number.isInteger(examinationId) || examinationId <= 0 || !Number.isInteger(classSubjectId) || classSubjectId <= 0) {
      return res.status(400).json({ message: 'Select an examination and one of your classes.' });
    }

    const [assignment] = await pool.execute(
      `SELECT es.id AS examSubjectId, es.max_marks AS maxMarks,
              cs.class_id, cs.academic_year_id AS academicYearId,
              c.name AS className, sub.name AS subjectName
         FROM exam_subjects es
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id AND t.academic_year_id = cs.academic_year_id
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
        WHERE es.examination_id = ? AND es.class_subject_id = ? AND cs.teacher_staff_id = ?
        LIMIT 1`,
      [examinationId, classSubjectId, staff.id]
    );
    if (!assignment.length) {
      return res.status(403).json({ message: 'You are not assigned to this examination paper.' });
    }

    const [roster] = await pool.execute(
      `SELECT s.id, e.id AS enrollmentId, s.admission_number, s.first_name, s.last_name
         FROM student_enrollments e
         INNER JOIN students s ON s.id = e.student_id
        WHERE e.class_id = ? AND e.academic_year_id = ? AND e.status = 'active'
        ORDER BY s.last_name, s.first_name`,
      [assignment[0].class_id, assignment[0].academicYearId]
    );

    const [markRows] = await pool.execute(
      `SELECT student_enrollment_id, score, remarks FROM marks WHERE exam_subject_id = ?`,
      [assignment[0].examSubjectId]
    );
    const marksByEnrollment = new Map(markRows.map((m) => [m.student_enrollment_id, m]));
    const [[submission]] = await pool.execute('SELECT status FROM mark_submissions WHERE exam_subject_id = ? LIMIT 1', [assignment[0].examSubjectId]);
    const [components] = await pool.execute(
      `SELECT id, name, max_marks AS maxMarks, weight_percent AS weightPercent
         FROM exam_subject_components WHERE exam_subject_id = ? ORDER BY sort_order, id`,
      [assignment[0].examSubjectId]
    );
    const [componentRows] = await pool.execute(
      `SELECT cm.component_id AS componentId, cm.student_enrollment_id AS enrollmentId, cm.score
         FROM component_marks cm
         INNER JOIN exam_subject_components ec ON ec.id = cm.component_id
        WHERE ec.exam_subject_id = ?`,
      [assignment[0].examSubjectId]
    );
    const scoresByEnrollment = new Map();
    for (const row of componentRows) {
      if (!scoresByEnrollment.has(row.enrollmentId)) scoresByEnrollment.set(row.enrollmentId, {});
      scoresByEnrollment.get(row.enrollmentId)[row.componentId] = Number(row.score);
    }

    return res.json({
      examSubject: {
        id: assignment[0].examSubjectId,
        maxMarks: Number(assignment[0].maxMarks),
        className: assignment[0].className,
        subjectName: assignment[0].subjectName,
        submissionStatus: submission?.status ?? 'draft',
        components: components.map((component) => ({ ...component, maxMarks: Number(component.maxMarks), weightPercent: Number(component.weightPercent) }))
      },
      students: roster.map((r) => {
        const mark = marksByEnrollment.get(r.enrollmentId);
        return {
          id: r.id,
          enrollmentId: r.enrollmentId,
          admissionNumber: r.admission_number,
          fullName: `${r.first_name} ${r.last_name}`,
          score: mark ? Number(mark.score) : null,
          remarks: mark ? mark.remarks : null,
          componentScores: scoresByEnrollment.get(r.enrollmentId) ?? {}
        };
      })
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveMarks(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const body = req.body || {};
    const examSubjectId = Number(body.examSubjectId);
    const entries = Array.isArray(body.entries) ? body.entries : [];
    if (!Number.isInteger(examSubjectId) || examSubjectId <= 0) {
      return res.status(400).json({ message: 'Select a valid examination paper.' });
    }

    const [assignment] = await pool.execute(
      `SELECT es.max_marks AS maxMarks, cs.class_id, cs.academic_year_id AS academicYearId
         FROM exam_subjects es
         INNER JOIN class_subjects cs ON cs.id = es.class_subject_id
         INNER JOIN examinations ex ON ex.id = es.examination_id
         INNER JOIN terms t ON t.id = ex.term_id AND t.academic_year_id = cs.academic_year_id
        WHERE es.id = ? AND cs.teacher_staff_id = ?
        LIMIT 1`,
      [examSubjectId, staff.id]
    );
    if (!assignment.length) {
      return res.status(403).json({ message: 'You are not assigned to this examination paper.' });
    }
    const maxMarks = Number(assignment[0].maxMarks);

    const [rosterRows] = await pool.execute(
      `SELECT e.id AS enrollmentId, e.student_id AS studentId
         FROM student_enrollments e
        WHERE e.class_id = ? AND e.academic_year_id = ? AND e.status = 'active'`,
      [assignment[0].class_id, assignment[0].academicYearId]
    );
    const enrollmentByStudent = new Map(rosterRows.map((row) => [Number(row.studentId), Number(row.enrollmentId)]));
    if (!rosterRows.length) return res.status(400).json({ message: 'There are no active students enrolled in this class for the examination year.' });
    if (body.submit === true) {
      const submittedStudentIds = entries.map((entry) => Number(entry.studentId));
      if (entries.length !== rosterRows.length || new Set(submittedStudentIds).size !== rosterRows.length || submittedStudentIds.some((id) => !enrollmentByStudent.has(id))) {
        return res.status(400).json({ message: 'Submission must contain exactly one mark sheet entry for every active student in the class.' });
      }
    }
    const [components] = await pool.execute(
      `SELECT id, max_marks AS maxMarks, weight_percent AS weightPercent
         FROM exam_subject_components WHERE exam_subject_id = ? ORDER BY sort_order, id`,
      [examSubjectId]
    );

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[submission]] = await connection.execute(
        'SELECT status FROM mark_submissions WHERE exam_subject_id = ? FOR UPDATE',
        [examSubjectId]
      );
      if (['submitted', 'approved', 'published'].includes(submission?.status)) {
        await connection.rollback();
        return res.status(409).json({ message: 'This mark sheet is locked while it is under review or published.' });
      }
      for (const entry of entries) {
        const studentId = Number(entry.studentId);
        const enrollmentId = enrollmentByStudent.get(studentId);
        let score = entry.score === null || entry.score === '' || entry.score === undefined ? null : Number(entry.score);
        if (!Number.isInteger(studentId) || !enrollmentId) {
          await connection.rollback();
          return res.status(400).json({ message: 'Every mark must belong to an active student enrolled in this class and year.' });
        }
        if (components.length) {
          const submittedComponents = entry.componentScores && typeof entry.componentScores === 'object' ? entry.componentScores : {};
          let weighted = 0;
          for (const component of components) {
            const componentScore = Number(submittedComponents[component.id]);
            if (!Number.isFinite(componentScore) || componentScore < 0 || componentScore > Number(component.maxMarks)) {
              await connection.rollback();
              return res.status(400).json({ message: 'Enter a valid score for every configured assessment component.' });
            }
            weighted += (componentScore / Number(component.maxMarks)) * Number(component.weightPercent);
          }
          score = Number(((weighted / 100) * maxMarks).toFixed(2));
          for (const component of components) {
            await connection.execute(
              `INSERT INTO component_marks (component_id, student_enrollment_id, score, entered_by)
               VALUES (?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE score = VALUES(score), entered_by = VALUES(entered_by), entered_at = CURRENT_TIMESTAMP`,
              [component.id, enrollmentId, Number(submittedComponents[component.id]), req.auth.userId]
            );
          }
        }
        if (score !== null && (!Number.isFinite(score) || score < 0 || score > maxMarks)) {
          await connection.rollback();
          return res.status(400).json({ message: `Scores must be between 0 and ${maxMarks}.` });
        }
        const remarks = typeof entry.remarks === 'string' && entry.remarks.trim() ? entry.remarks.trim().slice(0, 500) : null;
        if (score === null) {
          await connection.execute('DELETE FROM marks WHERE exam_subject_id = ? AND student_id = ?', [examSubjectId, studentId]);
        } else {
          await connection.execute(
            `INSERT INTO marks (exam_subject_id, student_id, student_enrollment_id, score, remarks, entered_by)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE student_enrollment_id = VALUES(student_enrollment_id), score = VALUES(score), remarks = VALUES(remarks), entered_by = VALUES(entered_by)`,
            [examSubjectId, studentId, enrollmentId, score, remarks, req.auth.userId]
          );
        }
      }
      if (body.submit === true) {
        const [saved] = await connection.execute('SELECT COUNT(*) AS total FROM marks WHERE exam_subject_id = ?', [examSubjectId]);
        if (Number(saved[0].total) !== rosterRows.length) {
          await connection.rollback();
          return res.status(400).json({ message: 'Enter a mark for every enrolled student before submitting this sheet.' });
        }
        await connection.execute(
          `INSERT INTO mark_submissions (exam_subject_id, teacher_staff_id, status, submitted_at)
           VALUES (?, ?, 'submitted', NOW())
           ON DUPLICATE KEY UPDATE status = 'submitted', submitted_at = NOW(), reviewed_by = NULL, reviewed_at = NULL, review_note = NULL`,
          [examSubjectId, staff.id]
        );
      } else {
        await connection.execute(
          `INSERT INTO mark_submissions (exam_subject_id, teacher_staff_id, status)
           VALUES (?, ?, 'draft')
           ON DUPLICATE KEY UPDATE status = 'draft'`,
          [examSubjectId, staff.id]
        );
      }
      await connection.execute(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address)
         VALUES (?, ?, 'exam_subject', ?, JSON_OBJECT('students', ?, 'status', ?), ?)`,
        [req.auth.userId, body.submit === true ? 'marks_submitted' : 'marks_saved', String(examSubjectId), entries.length, body.submit === true ? 'submitted' : 'draft', req.ip]
      );
      await connection.commit();
      return res.json({ message: body.submit === true ? 'Marks submitted for review.' : 'Draft marks saved.', status: body.submit === true ? 'submitted' : 'draft' });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Homework
// ---------------------------------------------------------------------------

export async function listHomework(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.json({ homework: [] });

    const [rows] = await pool.execute(
      `SELECT h.id, h.class_subject_id AS classSubjectId, h.title, h.description,
              h.due_date AS dueDate, h.created_at AS createdAt,
              c.name AS className, sub.name AS subjectName
         FROM homework h
         INNER JOIN class_subjects cs ON cs.id = h.class_subject_id
         INNER JOIN classes c ON c.id = cs.class_id
         INNER JOIN subjects sub ON sub.id = cs.subject_id
        WHERE h.teacher_staff_id = ?
        ORDER BY h.due_date DESC
        LIMIT 60`,
      [staff.id]
    );
    return res.json({ homework: rows });
  } catch (error) {
    return next(error);
  }
}

async function assertOwnClassSubject(staffId, classSubjectId) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM class_subjects WHERE id = ? AND teacher_staff_id = ? LIMIT 1`,
    [classSubjectId, staffId]
  );
  return rows.length > 0;
}

export async function createHomework(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const body = req.body || {};
    const classSubjectId = Number(body.classSubjectId);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 4000) : null;
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate : '';

    if (!Number.isInteger(classSubjectId) || classSubjectId <= 0 || !title || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      return res.status(400).json({ message: 'Provide the class, a title, and a due date (YYYY-MM-DD).' });
    }
    if (!(await assertOwnClassSubject(staff.id, classSubjectId))) {
      return res.status(403).json({ message: 'This class is not assigned to you.' });
    }

    const [result] = await pool.execute(
      `INSERT INTO homework (class_subject_id, teacher_staff_id, title, description, due_date)
       VALUES (?, ?, ?, ?, ?)`,
      [classSubjectId, staff.id, title.slice(0, 220), description, dueDate]
    );
    return res.status(201).json({ message: 'Homework added.', id: result.insertId });
  } catch (error) {
    return next(error);
  }
}

export async function updateHomework(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: 'Invalid homework id.' });

    const [owned] = await pool.execute('SELECT id FROM homework WHERE id = ? AND teacher_staff_id = ? LIMIT 1', [id, staff.id]);
    if (!owned.length) return res.status(404).json({ message: 'Homework not found.' });

    const body = req.body || {};
    const updates = [];
    const params = [];
    if (typeof body.title === 'string' && body.title.trim()) { updates.push('title = ?'); params.push(body.title.trim().slice(0, 220)); }
    if (typeof body.description === 'string') { updates.push('description = ?'); params.push(body.description.trim().slice(0, 4000) || null); }
    if (typeof body.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)) { updates.push('due_date = ?'); params.push(body.dueDate); }
    if (Number.isInteger(Number(body.classSubjectId)) && Number(body.classSubjectId) > 0) {
      if (!(await assertOwnClassSubject(staff.id, Number(body.classSubjectId)))) {
        return res.status(403).json({ message: 'This class is not assigned to you.' });
      }
      updates.push('class_subject_id = ?');
      params.push(Number(body.classSubjectId));
    }
    if (!updates.length) return res.status(400).json({ message: 'Nothing to update.' });

    params.push(id);
    await pool.execute(`UPDATE homework SET ${updates.join(', ')} WHERE id = ?`, params);
    return res.json({ message: 'Homework updated.' });
  } catch (error) {
    return next(error);
  }
}

export async function deleteHomework(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ message: 'Invalid homework id.' });

    const [result] = await pool.execute('DELETE FROM homework WHERE id = ? AND teacher_staff_id = ?', [id, staff.id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'Homework not found.' });
    return res.json({ message: 'Homework deleted.' });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Notices & events (read-only for teachers)
// ---------------------------------------------------------------------------

export async function listNotices(req, res, next) {
  try {
    const [notices] = await pool.execute(
      `SELECT id, title, excerpt, published_at AS publishedAt
         FROM news_articles
        WHERE status = 'published'
          AND (published_at IS NULL OR published_at <= CURRENT_TIMESTAMP)
        ORDER BY published_at DESC, created_at DESC
        LIMIT 20`
    );
    return res.json({ notices });
  } catch (error) {
    return next(error);
  }
}

export async function listEvents(req, res, next) {
  try {
    const [events] = await pool.execute(
      `SELECT id, title, venue, starts_at AS startsAt, status
         FROM events
        WHERE status = 'scheduled'
          AND starts_at >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 DAY)
        ORDER BY starts_at
        LIMIT 30`
    );
    return res.json({ events });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function getMyProfile(req, res, next) {
  try {
    const staff = await getStaffProfile(req.auth.userId);
    if (!staff) return res.status(404).json({ message: 'No staff record is linked to this account.' });
    return res.json({
      profile: {
        fullName: staff.full_name,
        email: staff.email,
        phone: staff.phone,
        employeeNumber: staff.employee_number,
        jobTitle: staff.job_title,
        department: staff.department,
        status: staff.status,
        hireDate: staff.hire_date
      }
    });
  } catch (error) {
    return next(error);
  }
}

// ---------------------------------------------------------------------------
// Messaging (simple internal messages between staff)
// ---------------------------------------------------------------------------

export async function listMessages(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT m.id, m.subject, m.body, m.created_at AS createdAt,
              sender.full_name AS senderName, sender.id AS senderId,
              recipient.full_name AS recipientName, recipient.id AS recipientId
         FROM messages m
         INNER JOIN users sender ON sender.id = m.sender_id
         INNER JOIN users recipient ON recipient.id = m.recipient_id
        WHERE m.sender_id = ? OR m.recipient_id = ?
        ORDER BY m.created_at DESC
        LIMIT 50`,
      [req.auth.userId, req.auth.userId]
    );
    return res.json({ messages: rows });
  } catch (error) {
    return next(error);
  }
}

export async function listColleagues(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, GROUP_CONCAT(r.name ORDER BY r.name SEPARATOR ', ') AS role
         FROM users u
         INNER JOIN user_roles ur ON ur.user_id = u.id
         INNER JOIN roles r ON r.id = ur.role_id
        WHERE u.is_active = TRUE AND u.id <> ?
        GROUP BY u.id, u.full_name
        ORDER BY u.full_name
        LIMIT 200`,
      [req.auth.userId]
    );
    return res.json({ colleagues: rows });
  } catch (error) {
    return next(error);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const body = req.body || {};
    const recipientId = Number(body.recipientId);
    const subject = typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim().slice(0, 220) : '(no subject)';
    const text = typeof body.body === 'string' && body.body.trim() ? body.body.trim().slice(0, 4000) : '';
    if (!Number.isInteger(recipientId) || recipientId <= 0 || !text) {
      return res.status(400).json({ message: 'Choose a recipient and write a message.' });
    }
    const [recipient] = await pool.execute('SELECT id FROM users WHERE id = ? AND is_active = TRUE LIMIT 1', [recipientId]);
    if (!recipient.length) return res.status(404).json({ message: 'Recipient not found.' });

    const [result] = await pool.execute(
      `INSERT INTO messages (sender_id, recipient_id, subject, body) VALUES (?, ?, ?, ?)`,
      [req.auth.userId, recipientId, subject, text]
    );
    return res.status(201).json({ message: 'Message sent.', id: result.insertId });
  } catch (error) {
    return next(error);
  }
}
