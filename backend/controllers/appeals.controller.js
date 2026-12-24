import { collection, nextId, writeAudit } from "../config/mongo-store.js";
import { verifyStudentCode } from "./results.controller.js";

const invalidCredentials = { message: "The student code or PIN is incorrect." };
const n = (value) => Number(value);
const one = (name, id) => collection(name).findOne({ id: n(id) });
const dateValue = (value) => (value instanceof Date ? value : new Date(value));

async function linkedStudent(userId) {
  const link = await collection("student_account_links").findOne({ user_id: n(userId) });
  return link ? { id: link.student_id } : null;
}

async function eligibleMarks(studentId) {
  const now = new Date();
  const [enrollments, marks, windows] = await Promise.all([
    collection("student_enrollments")
      .find({ student_id: n(studentId), status: { $in: ["active", "completed"] } })
      .toArray(),
    collection("marks")
      .find({ student_id: n(studentId) })
      .toArray(),
    collection("mark_appeal_windows").find({}).toArray(),
  ]);
  const enrollmentById = new Map(enrollments.map((row) => [row.id, row]));
  const used = new Set(
    (
      await collection("mark_appeals")
        .find({ student_id: n(studentId) })
        .toArray()
    ).map((row) => row.mark_id),
  );
  const output = [];
  for (const mark of marks) {
    if (used.has(mark.id)) continue;
    const enrollment =
      enrollmentById.get(mark.student_enrollment_id) ??
      enrollments.find((row) => row.student_id === mark.student_id);
    if (!enrollment) continue;
    const examSubject = await one("exam_subjects", mark.exam_subject_id);
    const exam = examSubject && (await one("examinations", examSubject.examination_id));
    const term = exam && (await one("terms", exam.term_id));
    const publication =
      term &&
      (await collection("class_term_publications").findOne({
        class_id: enrollment.class_id,
        term_id: term.id,
        status: "published",
      }));
    const window = windows.find(
      (row) =>
        row.examination_id === exam?.id &&
        dateValue(row.opens_at) <= now &&
        dateValue(row.closes_at) >= now,
    );
    const classSubject = examSubject && (await one("class_subjects", examSubject.class_subject_id));
    const teacher = classSubject && (await one("staff", classSubject.teacher_staff_id));
    if (!publication || !window || !teacher || teacher.status !== "active") continue;
    const [year, schoolClass, subject] = await Promise.all([
      term.academic_year_id ? one("academic_years", term.academic_year_id) : null,
      one("classes", enrollment.class_id),
      classSubject.subject_id ? one("subjects", classSubject.subject_id) : null,
    ]);
    output.push({
      markId: mark.id,
      examinationId: exam.id,
      examination: exam.name,
      termName: term.name,
      academicYear: year?.name,
      className: schoolClass?.name,
      subject: subject?.name,
      score: Number(mark.score),
      maxMarks: Number(examSubject.max_marks ?? examSubject.max_marks),
      opensAt: window.opens_at,
      closesAt: window.closes_at,
    });
  }
  return output;
}

async function createAppeal(studentId, markId, reason, actorUserId, ipAddress) {
  const options = await eligibleMarks(studentId);
  if (!options.some((item) => item.markId === n(markId)))
    return {
      status: 409,
      message:
        "This mark is not available for appeal. Check that results are published and the appeal period is open.",
    };
  const mark = await one("marks", markId);
  const examSubject = mark && (await one("exam_subjects", mark.exam_subject_id));
  const classSubject = examSubject && (await one("class_subjects", examSubject.class_subject_id));
  const id = await nextId("mark_appeals");
  try {
    await collection("mark_appeals").insertOne({
      _id: id,
      id,
      mark_id: n(markId),
      student_id: n(studentId),
      teacher_staff_id: classSubject.teacher_staff_id,
      reason,
      status: "teacher_review",
      created_at: new Date(),
    });
  } catch (error) {
    if (error.code === 11000)
      return { status: 409, message: "An appeal has already been submitted for this mark." };
    throw error;
  }
  await writeAudit({
    userId: actorUserId,
    action: "mark_appeal_submitted",
    entityType: "mark_appeal",
    entityId: id,
    details: { studentId: n(studentId), markId: n(markId) },
    ipAddress,
  });
  return { status: 201, id };
}

export async function getPublicAppealWindows(_req, res, next) {
  try {
    const now = new Date();
    const windows = await collection("mark_appeal_windows")
      .find({})
      .sort({ opens_at: -1 })
      .toArray();
    const output = await Promise.all(
      windows.map(async (window) => {
        const exam = await one("examinations", window.examination_id);
        const term = exam && (await one("terms", exam.term_id));
        const year = term && (await one("academic_years", term.academic_year_id));
        return {
          id: window.id,
          examinationId: exam?.id,
          examination: exam?.name,
          termName: term?.name,
          academicYear: year?.name,
          opensAt: window.opens_at,
          closesAt: window.closes_at,
          status:
            now < dateValue(window.opens_at)
              ? "upcoming"
              : now <= dateValue(window.closes_at)
                ? "open"
                : "closed",
        };
      }),
    );
    return res.json({ windows: output });
  } catch (error) {
    return next(error);
  }
}

export async function getPublicAppealOptions(req, res, next) {
  try {
    const student = await verifyStudentCode(req.body?.code, req.body?.pin);
    if (!student) return res.status(401).json(invalidCredentials);
    return res.json({ marks: await eligibleMarks(student.id) });
  } catch (error) {
    return next(error);
  }
}
async function submit(req, res, student, actorId) {
  const markId = n(req.body?.markId);
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (!Number.isInteger(markId) || markId <= 0 || reason.length < 10 || reason.length > 2000)
    return res
      .status(400)
      .json({ message: "Select a mark and explain the issue in 10 to 2,000 characters." });
  const result = await createAppeal(student.id, markId, reason, actorId, req.ip);
  if (result.status !== 201) return res.status(result.status).json({ message: result.message });
  return res
    .status(201)
    .json({ message: "Your appeal was sent to the subject teacher for review." });
}
export async function submitPublicAppeal(req, res, next) {
  try {
    const student = await verifyStudentCode(req.body?.code, req.body?.pin);
    if (!student) return res.status(401).json(invalidCredentials);
    return await submit(req, res, student, null);
  } catch (error) {
    return next(error);
  }
}
export async function getOwnAppealOptions(req, res, next) {
  try {
    const student = await linkedStudent(req.auth.userId);
    if (!student)
      return res
        .status(404)
        .json({ message: "This student account is not linked to a student record." });
    return res.json({ marks: await eligibleMarks(student.id) });
  } catch (error) {
    return next(error);
  }
}
export async function submitOwnAppeal(req, res, next) {
  try {
    const student = await linkedStudent(req.auth.userId);
    if (!student)
      return res
        .status(404)
        .json({ message: "This student account is not linked to a student record." });
    return await submit(req, res, student, req.auth.userId);
  } catch (error) {
    return next(error);
  }
}

export async function getAppealWindowConfiguration(_req, res, next) {
  try {
    const exams = await collection("examinations").find({}).sort({ id: -1 }).toArray();
    const output = [];
    for (const exam of exams) {
      const hasSubjects = await collection("exam_subjects").findOne({ examination_id: exam.id });
      if (!hasSubjects) continue;
      const term = await one("terms", exam.term_id);
      const year = term && (await one("academic_years", term.academic_year_id));
      const window = await collection("mark_appeal_windows").findOne({ examination_id: exam.id });
      output.push({
        examinationId: exam.id,
        examination: exam.name,
        termName: term?.name,
        academicYear: year?.name,
        windowId: window?.id,
        opensAt: window?.opens_at,
        closesAt: window?.closes_at,
      });
    }
    return res.json({ examinations: output });
  } catch (error) {
    return next(error);
  }
}

export async function saveAppealWindow(req, res, next) {
  try {
    const examinationId = n(req.params.examinationId);
    const opensAt = new Date(req.body?.opensAt);
    const closesAt = new Date(req.body?.closesAt);
    if (
      !Number.isInteger(examinationId) ||
      examinationId <= 0 ||
      Number.isNaN(opensAt.valueOf()) ||
      Number.isNaN(closesAt.valueOf()) ||
      closesAt <= opensAt
    )
      return res
        .status(400)
        .json({ message: "Choose an examination and a closing time after the opening time." });
    if (!(await one("examinations", examinationId)))
      return res.status(404).json({ message: "Examination not found." });
    const id = await nextId("mark_appeal_windows");
    await collection("mark_appeal_windows").updateOne(
      { examination_id: examinationId },
      {
        $set: {
          opens_at: opensAt,
          closes_at: closesAt,
          updated_by: n(req.auth.userId),
          updated_at: new Date(),
        },
        $setOnInsert: {
          id,
          _id: id,
          examination_id: examinationId,
          created_by: n(req.auth.userId),
        },
      },
      { upsert: true },
    );
    await writeAudit({
      userId: req.auth.userId,
      action: "mark_appeal_window_configured",
      entityType: "examination",
      entityId: examinationId,
      details: { opensAt, closesAt },
      ipAddress: req.ip,
    });
    return res.json({ message: "Appeal period saved." });
  } catch (error) {
    return next(error);
  }
}

export async function listMarkAppeals(req, res, next) {
  try {
    const isAdmin = req.auth.roles.some((role) =>
      ["super_admin", "school_admin", "head_teacher"].includes(role),
    );
    const staff = await collection("staff").findOne({ user_id: n(req.auth.userId) });
    const filter = isAdmin ? {} : { teacher_staff_id: staff?.id, status: "teacher_review" };
    const appeals = await collection("mark_appeals")
      .find(filter)
      .sort({ created_at: -1 })
      .limit(300)
      .toArray();
    const output = [];
    for (const appeal of appeals) {
      const [student, mark] = await Promise.all([
        one("students", appeal.student_id),
        one("marks", appeal.mark_id),
      ]);
      const examSubject = mark && (await one("exam_subjects", mark.exam_subject_id));
      const exam = examSubject && (await one("examinations", examSubject.examination_id));
      const term = exam && (await one("terms", exam.term_id));
      const year = term && (await one("academic_years", term.academic_year_id));
      const cs = examSubject && (await one("class_subjects", examSubject.class_subject_id));
      const subject = cs && (await one("subjects", cs.subject_id));
      const schoolClass = cs && (await one("classes", cs.class_id));
      const assignedStaff = await one("staff", appeal.teacher_staff_id);
      const assignedTeacher = assignedStaff && (await one("users", assignedStaff.user_id));
      output.push({
        id: appeal.id,
        status: appeal.status,
        reason: appeal.reason,
        teacherResponse: appeal.teacher_response,
        decisionNote: appeal.decision_note,
        submittedAt: appeal.created_at,
        teacherRespondedAt: appeal.teacher_responded_at,
        decidedAt: appeal.decided_at,
        studentId: student?.id,
        studentName: `${student?.first_name ?? ""} ${student?.last_name ?? ""}`.trim(),
        studentCode: student?.smds_code,
        examination: exam?.name,
        termName: term?.name,
        academicYear: year?.name,
        subject: subject?.name,
        score: mark?.score,
        maxMarks: examSubject?.max_marks,
        className: schoolClass?.name,
        assignedTeacherUserId: assignedStaff?.user_id,
        assignedTeacher: assignedTeacher?.full_name,
      });
    }
    return res.json({ appeals: output });
  } catch (error) {
    return next(error);
  }
}

export async function respondToMarkAppeal(req, res, next) {
  try {
    const id = n(req.params.id);
    const response = typeof req.body?.response === "string" ? req.body.response.trim() : "";
    if (!Number.isInteger(id) || response.length < 5 || response.length > 2000)
      return res.status(400).json({ message: "Write a response of 5 to 2,000 characters." });
    const staff = await collection("staff").findOne({ user_id: n(req.auth.userId) });
    const appeal = await collection("mark_appeals").findOne({ id, teacher_staff_id: staff?.id });
    if (!appeal)
      return res.status(404).json({ message: "Appeal not found for your assigned subjects." });
    if (appeal.status !== "teacher_review")
      return res
        .status(409)
        .json({ message: "This appeal is no longer awaiting a teacher response." });
    await collection("mark_appeals").updateOne(
      { id, status: "teacher_review" },
      {
        $set: {
          teacher_response: response,
          teacher_responded_by: n(req.auth.userId),
          teacher_responded_at: new Date(),
          status: "admin_review",
        },
      },
    );
    await writeAudit({
      userId: req.auth.userId,
      action: "mark_appeal_teacher_responded",
      entityType: "mark_appeal",
      entityId: id,
      ipAddress: req.ip,
    });
    return res.json({ message: "Teacher response submitted for the final decision." });
  } catch (error) {
    return next(error);
  }
}

export async function decideMarkAppeal(req, res, next) {
  try {
    const id = n(req.params.id);
    const decision = req.body?.decision;
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    if (
      !Number.isInteger(id) ||
      !["approved", "rejected"].includes(decision) ||
      note.length < 5 ||
      note.length > 2000
    )
      return res
        .status(400)
        .json({ message: "Choose approve or reject and provide a decision note." });
    const appeal = await collection("mark_appeals").findOne({ id });
    if (!appeal) return res.status(404).json({ message: "Appeal not found." });
    if (appeal.status !== "admin_review")
      return res
        .status(409)
        .json({ message: "The teacher must respond before the final decision." });
    await collection("mark_appeals").updateOne(
      { id, status: "admin_review" },
      {
        $set: {
          status: decision,
          decision_note: note,
          decided_by: n(req.auth.userId),
          decided_at: new Date(),
        },
      },
    );
    await writeAudit({
      userId: req.auth.userId,
      action: "mark_appeal_decided",
      entityType: "mark_appeal",
      entityId: id,
      details: { decision, note },
      ipAddress: req.ip,
    });
    return res.json({ message: `Appeal ${decision}.` });
  } catch (error) {
    return next(error);
  }
}
