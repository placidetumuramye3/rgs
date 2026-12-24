import { collection, nextId, writeAudit } from "../config/mongo-store.js";

const all = (name, query = {}) => collection(name).find(query).toArray();
const insert = async (name, fields) => {
  const id = await nextId(name);
  await collection(name).insertOne({ _id: id, id, ...fields });
  return id;
};
const bad = (res, message) => res.status(400).json({ message });
const fullName = (person) => [person?.first_name, person?.last_name].filter(Boolean).join(" ");
const dateValue = (value) => (value ? new Date(value) : null);

async function getStaff(userId) {
  return collection("staff").findOne({ user_id: Number(userId), status: "active" });
}

async function assignmentsFor(staffId) {
  return all("class_subjects", { teacher_staff_id: Number(staffId) });
}

function withinRange(value, start, end) {
  const date = dateValue(value);
  return date && date >= start && date < end;
}

export async function getTeacherOverview(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const assignments = await assignmentsFor(staff.id);
    const classIds = [...new Set(assignments.map((row) => row.class_id))];
    const yearIds = [...new Set(assignments.map((row) => row.academic_year_id))];
    const now = new Date();
    const end = new Date(now);
    end.setUTCHours(23, 59, 59, 999);
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    const [classes, enrollments, attendance, exams, examSubjects, submissions, events, notices] =
      await Promise.all([
        all("classes", { id: { $in: classIds } }),
        all("student_enrollments", {
          class_id: { $in: classIds },
          academic_year_id: { $in: yearIds },
          status: "active",
        }),
        all("attendance_sessions", {
          class_id: { $in: classIds },
          date: { $gte: start, $lte: end },
        }),
        all("examinations", { academic_year_id: { $in: yearIds } }),
        all("exam_subjects"),
        all("mark_submissions"),
        all("events", { status: "scheduled" }),
        all("news_articles", { status: "published" }),
      ]);
    const examIds = new Set(exams.map((row) => row.id));
    const assignmentIds = new Set(assignments.map((row) => row.id));
    const openExamSubjects = examSubjects.filter(
      (row) => assignmentIds.has(row.class_subject_id) && examIds.has(row.examination_id),
    );
    const closedSubmissionIds = new Set(
      submissions
        .filter((row) => row.status === "submitted" || row.status === "approved")
        .map((row) => row.exam_subject_id),
    );
    const upcomingEvents = events
      .filter((event) => dateValue(event.starts_at) >= now)
      .sort((a, b) => dateValue(a.starts_at) - dateValue(b.starts_at))
      .slice(0, 5);
    const currentNotices = notices
      .filter((item) => !item.published_at || dateValue(item.published_at) <= now)
      .sort(
        (a, b) =>
          dateValue(b.published_at ?? b.created_at) - dateValue(a.published_at ?? a.created_at),
      )
      .slice(0, 5);
    return res.json({
      classes: classes.length,
      students: enrollments.length,
      attendanceSessionsToday: attendance.length,
      marksToSubmit: openExamSubjects.filter((row) => !closedSubmissionIds.has(row.id)).length,
      upcomingEvents: upcomingEvents.map((row) => ({
        id: row.id,
        title: row.title,
        startsAt: row.starts_at,
        venue: row.venue ?? null,
      })),
      notices: currentNotices.map((row) => ({
        id: row.id,
        title: row.title,
        excerpt: row.excerpt ?? null,
        publishedAt: row.published_at ?? null,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyClasses(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const assignments = await assignmentsFor(staff.id);
    const [classes, subjects, years, enrollments] = await Promise.all([
      all("classes"),
      all("subjects"),
      all("academic_years"),
      all("student_enrollments", { status: "active" }),
    ]);
    const classById = new Map(classes.map((row) => [row.id, row]));
    const subjectById = new Map(subjects.map((row) => [row.id, row]));
    const yearById = new Map(years.map((row) => [row.id, row]));
    return res.json({
      classes: assignments.map((assignment) => ({
        id: assignment.id,
        classId: assignment.class_id,
        className: classById.get(assignment.class_id)?.name ?? "",
        subjectId: assignment.subject_id,
        subject: subjectById.get(assignment.subject_id)?.name ?? "",
        academicYearId: assignment.academic_year_id,
        academicYear: yearById.get(assignment.academic_year_id)?.name ?? "",
        students: enrollments.filter(
          (row) =>
            row.class_id === assignment.class_id &&
            row.academic_year_id === assignment.academic_year_id,
        ).length,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAttendanceForClass(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const classId = Number(req.query.classId);
    const academicYearId = Number(req.query.academicYearId);
    const date =
      typeof req.query.date === "string" ? req.query.date : new Date().toISOString().slice(0, 10);
    const assignment = (await assignmentsFor(staff.id)).find(
      (row) => row.class_id === classId && row.academic_year_id === academicYearId,
    );
    if (!assignment)
      return res
        .status(403)
        .json({ message: "You are not assigned to this class and academic year." });
    const [enrollments, students, sessions] = await Promise.all([
      all("student_enrollments", {
        class_id: classId,
        academic_year_id: academicYearId,
        status: "active",
      }),
      all("students"),
      all("attendance_sessions", { class_id: classId, academic_year_id: academicYearId, date }),
    ]);
    const studentById = new Map(students.map((row) => [row.id, row]));
    const session = sessions[0];
    const records = session ? await all("attendance_records", { session_id: session.id }) : [];
    const recordByStudent = new Map(records.map((row) => [row.student_id, row]));
    return res.json({
      date,
      students: enrollments.map((enrollment) => {
        const student = studentById.get(enrollment.student_id);
        const record = recordByStudent.get(enrollment.student_id);
        return {
          studentId: enrollment.student_id,
          enrollmentId: enrollment.id,
          admissionNumber: student?.admission_number ?? "",
          fullName: fullName(student),
          status: record?.status ?? null,
          remarks: record?.remarks ?? null,
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveAttendance(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const classId = Number(req.body?.classId);
    const academicYearId = Number(req.body?.academicYearId);
    const date = req.body?.date;
    const entries = Array.isArray(req.body?.records) ? req.body.records : [];
    if (
      !Number.isInteger(classId) ||
      !Number.isInteger(academicYearId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ||
      entries.length > 500
    )
      return bad(res, "Provide a class, academic year, date, and attendance records.");
    const assignment = (await assignmentsFor(staff.id)).find(
      (row) => row.class_id === classId && row.academic_year_id === academicYearId,
    );
    if (!assignment)
      return res
        .status(403)
        .json({ message: "You are not assigned to this class and academic year." });
    const enrollments = await all("student_enrollments", {
      class_id: classId,
      academic_year_id: academicYearId,
      status: "active",
    });
    const enrollmentByStudent = new Map(enrollments.map((row) => [row.student_id, row]));
    const validStatuses = new Set(["present", "absent", "late", "excused"]);
    for (const entry of entries)
      if (!enrollmentByStudent.has(Number(entry.studentId)) || !validStatuses.has(entry.status))
        return bad(res, "One or more attendance records are invalid.");
    let session = await collection("attendance_sessions").findOne({
      class_id: classId,
      academic_year_id: academicYearId,
      date,
    });
    if (!session) {
      const id = await insert("attendance_sessions", {
        class_id: classId,
        academic_year_id: academicYearId,
        date,
        taken_by: req.auth.userId,
        created_at: new Date(),
      });
      session = { id };
    }
    const records = collection("attendance_records");
    for (const entry of entries) {
      const studentId = Number(entry.studentId);
      const existing = await records.findOne({ session_id: session.id, student_id: studentId });
      const id = existing?.id ?? (await nextId("attendance_records"));
      await records.updateOne(
        { session_id: session.id, student_id: studentId },
        {
          $set: {
            status: entry.status,
            remarks:
              typeof entry.remarks === "string" ? entry.remarks.trim().slice(0, 500) || null : null,
            recorded_by: req.auth.userId,
            updated_at: new Date(),
          },
          $setOnInsert: {
            _id: id,
            id,
            enrollment_id: enrollmentByStudent.get(studentId).id,
            session_id: session.id,
            student_id: studentId,
          },
        },
        { upsert: true },
      );
    }
    await writeAudit({
      userId: req.auth.userId,
      action: "attendance_saved",
      entityType: "attendance_session",
      entityId: session.id,
      details: { date, count: entries.length },
      ipAddress: req.ip,
    });
    return res.json({ message: "Attendance saved.", count: entries.length });
  } catch (error) {
    return next(error);
  }
}

export async function getExaminations(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const assignments = await assignmentsFor(staff.id);
    const [examSubjects, exams, classes, subjects, terms, years, submissions] = await Promise.all([
      all("exam_subjects", { class_subject_id: { $in: assignments.map((row) => row.id) } }),
      all("examinations"),
      all("classes"),
      all("subjects"),
      all("terms"),
      all("academic_years"),
      all("mark_submissions"),
    ]);
    const assignById = new Map(assignments.map((row) => [row.id, row]));
    const mapById = (rows) => new Map(rows.map((row) => [row.id, row]));
    const examById = mapById(exams);
    const classById = mapById(classes);
    const subjectById = mapById(subjects);
    const termById = mapById(terms);
    const yearById = mapById(years);
    const submissionByExam = mapById(submissions);
    return res.json({
      examinations: examSubjects
        .map((row) => {
          const assignment = assignById.get(row.class_subject_id);
          const exam = examById.get(row.examination_id);
          const term = termById.get(exam?.term_id);
          return {
            examSubjectId: row.id,
            examinationId: exam?.id,
            examination: exam?.name,
            termName: term?.name,
            academicYear: yearById.get(term?.academic_year_id)?.name,
            className: classById.get(assignment?.class_id)?.name,
            subject: subjectById.get(assignment?.subject_id)?.name,
            maxMarks: Number(row.max_marks),
            status: submissionByExam.get(row.id)?.status ?? "draft",
          };
        })
        .filter((row) => row.examinationId)
        .sort(
          (a, b) =>
            String(b.academicYear).localeCompare(String(a.academicYear)) ||
            String(a.examination).localeCompare(String(b.examination)),
        ),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getExamRoster(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    const examSubjectId = Number(req.query.examSubjectId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const examSubject = await collection("exam_subjects").findOne({ id: examSubjectId });
    if (!examSubject) return res.status(404).json({ message: "Examination subject not found." });
    const assignment = (await assignmentsFor(staff.id)).find(
      (row) => row.id === examSubject.class_subject_id,
    );
    if (!assignment)
      return res.status(403).json({ message: "You are not assigned to this examination subject." });
    const [enrollments, students, marks, components, componentMarks, submission] =
      await Promise.all([
        all("student_enrollments", {
          class_id: assignment.class_id,
          academic_year_id: assignment.academic_year_id,
          status: "active",
        }),
        all("students"),
        all("marks", { exam_subject_id: examSubjectId }),
        all("exam_subject_components", { exam_subject_id: examSubjectId }),
        all("component_marks"),
        collection("mark_submissions").findOne({ exam_subject_id: examSubjectId }),
      ]);
    const studentById = new Map(students.map((row) => [row.id, row]));
    const markByEnrollment = new Map(marks.map((row) => [row.student_enrollment_id, row]));
    return res.json({
      examSubjectId,
      maxMarks: Number(examSubject.max_marks),
      status: submission?.status ?? "draft",
      components: components
        .sort((a, b) => Number(a.sort_order) - Number(b.sort_order))
        .map((row) => ({
          id: row.id,
          name: row.name,
          maxMarks: Number(row.max_marks),
          weightPercent: Number(row.weight_percent),
        })),
      students: enrollments.map((enrollment) => {
        const student = studentById.get(enrollment.student_id);
        const mark = markByEnrollment.get(enrollment.id);
        return {
          studentId: enrollment.student_id,
          enrollmentId: enrollment.id,
          admissionNumber: student?.admission_number ?? "",
          fullName: fullName(student),
          score: mark?.score ?? null,
          remarks: mark?.remarks ?? null,
          components: componentMarks
            .filter((row) => row.student_enrollment_id === enrollment.id)
            .map((row) => ({ componentId: row.component_id, score: row.score })),
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveMarks(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    const examSubjectId = Number(req.body?.examSubjectId);
    const entries = Array.isArray(req.body?.marks) ? req.body.marks : [];
    const submit = req.body?.submit === true;
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const examSubject = await collection("exam_subjects").findOne({ id: examSubjectId });
    if (!examSubject) return res.status(404).json({ message: "Examination subject not found." });
    const assignment = (await assignmentsFor(staff.id)).find(
      (row) => row.id === examSubject.class_subject_id,
    );
    if (!assignment)
      return res.status(403).json({ message: "You are not assigned to this examination subject." });
    const submission = await collection("mark_submissions").findOne({
      exam_subject_id: examSubjectId,
    });
    if (submission?.status === "approved")
      return res.status(409).json({ message: "Approved marks cannot be changed." });
    const enrollments = await all("student_enrollments", {
      class_id: assignment.class_id,
      academic_year_id: assignment.academic_year_id,
      status: "active",
    });
    const byStudent = new Map(enrollments.map((row) => [row.student_id, row]));
    for (const entry of entries)
      if (
        !byStudent.has(Number(entry.studentId)) ||
        (entry.score != null &&
          (!Number.isFinite(Number(entry.score)) ||
            Number(entry.score) < 0 ||
            Number(entry.score) > Number(examSubject.max_marks)))
      )
        return bad(res, "One or more marks are invalid.");
    for (const entry of entries) {
      const studentId = Number(entry.studentId);
      const enrollment = byStudent.get(studentId);
      const existing = await collection("marks").findOne({
        exam_subject_id: examSubjectId,
        student_id: studentId,
      });
      if (entry.score == null || entry.score === "") {
        if (existing) await collection("marks").deleteOne({ _id: existing._id });
        continue;
      }
      const id = existing?.id ?? (await nextId("marks"));
      await collection("marks").updateOne(
        { exam_subject_id: examSubjectId, student_id: studentId },
        {
          $set: {
            score: Number(entry.score),
            remarks: typeof entry.remarks === "string" ? entry.remarks.trim() || null : null,
            entered_by: req.auth.userId,
            entered_at: new Date(),
          },
          $setOnInsert: {
            _id: id,
            id,
            exam_subject_id: examSubjectId,
            student_id: studentId,
            student_enrollment_id: enrollment.id,
          },
        },
        { upsert: true },
      );
    }
    const submissionId = submission?.id ?? (await nextId("mark_submissions"));
    await collection("mark_submissions").updateOne(
      { exam_subject_id: examSubjectId },
      {
        $set: {
          teacher_staff_id: staff.id,
          status: submit ? "submitted" : "draft",
          submitted_at: submit ? new Date() : null,
          reviewed_by: null,
          reviewed_at: null,
          review_note: null,
        },
        $setOnInsert: { _id: submissionId, id: submissionId, exam_subject_id: examSubjectId },
      },
      { upsert: true },
    );
    await writeAudit({
      userId: req.auth.userId,
      action: submit ? "marks_submitted" : "marks_saved",
      entityType: "exam_subject",
      entityId: examSubjectId,
      details: { count: entries.length },
      ipAddress: req.ip,
    });
    return res.json({
      message: submit ? "Marks submitted for review." : "Marks saved as a draft.",
    });
  } catch (error) {
    return next(error);
  }
}

export async function listHomework(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const assignments = await assignmentsFor(staff.id);
    const homework = await all("homework", {
      class_subject_id: { $in: assignments.map((row) => row.id) },
    });
    return res.json({
      homework: homework
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map((row) => ({
          id: row.id,
          classSubjectId: row.class_subject_id,
          title: row.title,
          description: row.description,
          dueDate: row.due_date,
          createdAt: row.created_at,
        })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function createHomework(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    const classSubjectId = Number(req.body?.classSubjectId);
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    if (!title || title.length > 200)
      return bad(res, "Enter a homework title of 200 characters or fewer.");
    const assignment = (await assignmentsFor(staff.id)).find((row) => row.id === classSubjectId);
    if (!assignment)
      return res.status(403).json({ message: "You are not assigned to this class subject." });
    const id = await insert("homework", {
      class_subject_id: classSubjectId,
      teacher_staff_id: staff.id,
      title,
      description: req.body?.description ?? null,
      due_date: req.body?.dueDate ?? null,
      created_at: new Date(),
    });
    return res.status(201).json({ id, message: "Homework created." });
  } catch (error) {
    return next(error);
  }
}

export async function updateHomework(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    const id = Number(req.params.id);
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    if (!title || title.length > 200)
      return bad(res, "Enter a homework title of 200 characters or fewer.");
    const result = await collection("homework").updateOne(
      { id, teacher_staff_id: staff.id },
      {
        $set: {
          title,
          description: req.body?.description ?? null,
          due_date: req.body?.dueDate ?? null,
          updated_at: new Date(),
        },
      },
    );
    return result.matchedCount
      ? res.json({ message: "Homework updated." })
      : res.status(404).json({ message: "Homework item not found." });
  } catch (error) {
    return next(error);
  }
}

export async function deleteHomework(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const result = await collection("homework").deleteOne({
      id: Number(req.params.id),
      teacher_staff_id: staff.id,
    });
    return result.deletedCount
      ? res.json({ message: "Homework deleted." })
      : res.status(404).json({ message: "Homework item not found." });
  } catch (error) {
    return next(error);
  }
}

export async function listNotices(_req, res, next) {
  try {
    const now = new Date();
    const notices = await all("news_articles", { status: "published" });
    return res.json({
      notices: notices
        .filter((row) => !row.published_at || new Date(row.published_at) <= now)
        .sort(
          (a, b) =>
            new Date(b.published_at ?? b.created_at) - new Date(a.published_at ?? a.created_at),
        )
        .slice(0, 100)
        .map((row) => ({
          id: row.id,
          title: row.title,
          excerpt: row.excerpt ?? null,
          publishedAt: row.published_at ?? null,
        })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function listEvents(_req, res, next) {
  try {
    const now = new Date();
    const events = await all("events", { status: "scheduled" });
    return res.json({
      events: events
        .filter((row) => new Date(row.starts_at) >= now)
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
        .slice(0, 100)
        .map((row) => ({
          id: row.id,
          title: row.title,
          venue: row.venue ?? null,
          startsAt: row.starts_at,
          status: row.status,
        })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyProfile(req, res, next) {
  try {
    const staff = await getStaff(req.auth.userId);
    if (!staff)
      return res
        .status(404)
        .json({ message: "No active teacher profile is linked to this account." });
    const user = await collection("users").findOne({ id: req.auth.userId });
    return res.json({
      profile: {
        id: staff.id,
        fullName: user?.full_name ?? fullName(staff),
        email: user?.email ?? null,
        phone: staff.phone ?? user?.phone ?? null,
        employeeNumber: staff.employee_number,
        jobTitle: staff.job_title,
        department: staff.department ?? null,
        status: staff.status,
        hireDate: staff.hire_date ?? null,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function listMessages(req, res, next) {
  try {
    const messages = await all("messages", {
      $or: [{ sender_id: req.auth.userId }, { recipient_id: req.auth.userId }],
    });
    const [users] = await Promise.all([all("users")]);
    const userById = new Map(users.map((row) => [row.id, row]));
    return res.json({
      messages: messages
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 50)
        .map((row) => ({
          id: row.id,
          subject: row.subject,
          body: row.body,
          createdAt: row.created_at,
          senderName: userById.get(row.sender_id)?.full_name ?? "",
          senderId: row.sender_id,
          recipientName: userById.get(row.recipient_id)?.full_name ?? "",
          recipientId: row.recipient_id,
        })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function listColleagues(req, res, next) {
  try {
    const [users, links, roleRows] = await Promise.all([
      all("users", { is_active: true, id: { $ne: req.auth.userId } }),
      all("user_roles"),
      all("roles"),
    ]);
    const roleById = new Map(roleRows.map((row) => [row.id, row.name]));
    return res.json({
      colleagues: users
        .map((user) => ({
          id: user.id,
          fullName: user.full_name,
          role: links
            .filter((link) => link.user_id === user.id)
            .map((link) => roleById.get(link.role_id))
            .filter(Boolean)
            .sort()
            .join(", "),
        }))
        .filter((row) => row.role)
        .sort((a, b) => a.fullName.localeCompare(b.fullName))
        .slice(0, 200),
    });
  } catch (error) {
    return next(error);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const body = req.body || {};
    const recipientId = Number(body.recipientId);
    const subject =
      typeof body.subject === "string" && body.subject.trim()
        ? body.subject.trim().slice(0, 220)
        : "(no subject)";
    const text =
      typeof body.body === "string" && body.body.trim() ? body.body.trim().slice(0, 4000) : "";
    if (!Number.isInteger(recipientId) || recipientId <= 0 || !text)
      return bad(res, "Choose a recipient and write a message.");
    if (!(await collection("users").findOne({ id: recipientId, is_active: true })))
      return res.status(404).json({ message: "Recipient not found." });
    const id = await insert("messages", {
      sender_id: req.auth.userId,
      recipient_id: recipientId,
      subject,
      body: text,
      created_at: new Date(),
    });
    return res.status(201).json({ message: "Message sent.", id });
  } catch (error) {
    return next(error);
  }
}
