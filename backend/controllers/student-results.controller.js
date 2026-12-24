import { collection, getRoles, nextId, writeAudit } from "../config/mongo-store.js";

async function findLinkedStudent(userId) {
  const link = await collection("student_account_links").findOne({ user_id: Number(userId) });
  if (!link) return null;
  const student = await collection("students").findOne({ id: link.student_id });
  return student
    ? {
        ...student,
        code: student.smds_code,
        firstName: student.first_name,
        lastName: student.last_name,
      }
    : null;
}

function dateTime(value) {
  if (!value) return 0;
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? 0 : parsed.getTime();
}

async function publishedTerms(studentId) {
  const enrollments = await collection("student_enrollments")
    .find({ student_id: Number(studentId), status: { $in: ["active", "completed"] } })
    .toArray();
  const publications = await collection("class_term_publications")
    .find({ class_id: { $in: enrollments.map((row) => row.class_id) }, status: "published" })
    .toArray();
  const academicYears = await collection("academic_years").find({}).toArray();
  const terms = await collection("terms").find({}).toArray();
  const yearById = new Map(academicYears.map((row) => [row.id, row]));
  const termById = new Map(terms.map((row) => [row.id, row]));
  const yearIds = new Set(enrollments.map((row) => row.academic_year_id));
  const enrolledPublications = publications.filter((publication) => {
    const term = termById.get(publication.term_id);
    return term && yearIds.has(term.academic_year_id);
  });
  const unique = new Map();
  for (const publication of enrolledPublications) {
    const term = termById.get(publication.term_id);
    const year = yearById.get(term?.academic_year_id);
    if (!term || !year) continue;
    unique.set(term.id, {
      termId: term.id,
      termName: term.name,
      academicYearId: year.id,
      academicYear: year.name,
      _yearStart: year.start_date,
      _termStart: term.start_date,
    });
  }
  return [...unique.values()]
    .sort(
      (a, b) =>
        dateTime(b._yearStart) - dateTime(a._yearStart) ||
        dateTime(b._termStart) - dateTime(a._termStart),
    )
    .map(({ _yearStart, _termStart, ...term }) => term);
}

async function resultsForStudent(student, termId) {
  const enrollments = await collection("student_enrollments")
    .find({ student_id: student.id, status: { $in: ["active", "completed"] } })
    .toArray();
  const enrollmentById = new Map(enrollments.map((row) => [row.id, row]));
  const classIds = new Set(enrollments.map((row) => row.class_id));
  const yearIds = new Set(enrollments.map((row) => row.academic_year_id));
  const publication = await collection("class_term_publications").findOne({
    class_id: { $in: [...classIds] },
    term_id: Number(termId),
    status: "published",
  });
  if (!publication) return null;
  const [
    academicYears,
    terms,
    classes,
    examinations,
    examSubjects,
    classSubjects,
    subjects,
    marks,
    bands,
  ] = await Promise.all([
    collection("academic_years")
      .find({ id: { $in: [...yearIds] } })
      .toArray(),
    collection("terms")
      .find({ id: Number(termId) })
      .toArray(),
    collection("classes")
      .find({ id: { $in: [...classIds] } })
      .toArray(),
    collection("examinations")
      .find({ term_id: Number(termId) })
      .toArray(),
    collection("exam_subjects").find({}).toArray(),
    collection("class_subjects")
      .find({ class_id: { $in: [...classIds] }, academic_year_id: { $in: [...yearIds] } })
      .toArray(),
    collection("subjects").find({}).toArray(),
    collection("marks")
      .find({ student_id: student.id, student_enrollment_id: { $in: [...enrollmentById.keys()] } })
      .toArray(),
    collection("grading_bands")
      .find({ academic_year_id: { $in: [...yearIds] } })
      .toArray(),
  ]);
  const term = terms[0];
  const examById = new Map(examinations.map((row) => [row.id, row]));
  const classById = new Map(classes.map((row) => [row.id, row]));
  const yearById = new Map(academicYears.map((row) => [row.id, row]));
  const classSubjectById = new Map(classSubjects.map((row) => [row.id, row]));
  const subjectById = new Map(subjects.map((row) => [row.id, row]));
  const enrollment = enrollments.find(
    (row) =>
      row.class_id === publication.class_id && row.academic_year_id === term?.academic_year_id,
  );
  if (!term || !enrollment) return null;
  const relatedMarks = marks.filter((mark) => mark.student_enrollment_id === enrollment.id);
  const rows = relatedMarks
    .flatMap((mark) => {
      const examSubject = examSubjects.find((row) => row.id === mark.exam_subject_id);
      const exam = examById.get(examSubject?.examination_id);
      const classSubject = classSubjectById.get(examSubject?.class_subject_id);
      const subject = subjectById.get(classSubject?.subject_id);
      if (
        !exam ||
        !classSubject ||
        !subject ||
        classSubject.class_id !== enrollment.class_id ||
        classSubject.academic_year_id !== enrollment.academic_year_id
      )
        return [];
      const percent = Number(examSubject.max_marks)
        ? (Number(mark.score) / Number(examSubject.max_marks)) * 100
        : 0;
      const band = bands.find(
        (item) =>
          percent >= Number(item.minimum_percent) && percent <= Number(item.maximum_percent),
      );
      return [
        {
          className: classById.get(enrollment.class_id)?.name,
          termName: term.name,
          academicYear: yearById.get(enrollment.academic_year_id)?.name,
          examination: exam.name,
          subjectName: subject.name,
          maxMarks: Number(examSubject.max_marks),
          score: Number(mark.score),
          remarks: mark.remarks ?? null,
          grade: band?.grade ?? null,
          gradeDescription: band?.description ?? null,
          rankingEnabled: Boolean(publication.ranking_enabled),
          _examStart: exam.start_date,
        },
      ];
    })
    .sort(
      (a, b) =>
        dateTime(a._examStart) - dateTime(b._examStart) ||
        a.subjectName.localeCompare(b.subjectName),
    );
  if (!rows.length) return null;
  return {
    student: { fullName: `${student.first_name} ${student.last_name}`, code: student.smds_code },
    enrollment: {
      className: rows[0].className,
      academicYear: rows[0].academicYear,
      term: rows[0].termName,
    },
    results: rows.map((row) => ({
      examination: row.examination,
      subject: row.subjectName,
      score: row.score,
      maxMarks: row.maxMarks,
      percentage: Number(((row.score / row.maxMarks) * 100).toFixed(2)),
      grade: row.grade,
      gradeDescription: row.gradeDescription,
      remarks: row.remarks,
    })),
    rankingEnabled: rows[0].rankingEnabled,
  };
}

export async function getOwnResultTerms(req, res, next) {
  try {
    const student = await findLinkedStudent(req.auth.userId);
    if (!student)
      return res.status(404).json({
        message:
          "This student account is not linked to a student record. Contact the school office.",
      });
    return res.json({ terms: await publishedTerms(student.id) });
  } catch (error) {
    return next(error);
  }
}

export async function getOwnResults(req, res, next) {
  try {
    const student = await findLinkedStudent(req.auth.userId);
    if (!student)
      return res.status(404).json({
        message:
          "This student account is not linked to a student record. Contact the school office.",
      });
    const termId = Number(req.query.termId);
    if (!Number.isInteger(termId) || termId <= 0)
      return res.status(400).json({ message: "Select an academic term." });
    const report = await resultsForStudent(student, termId);
    if (!report)
      return res.status(404).json({ message: "No published results are available for that term." });
    return res.json(report);
  } catch (error) {
    return next(error);
  }
}

export async function getStudentAccountLinks(_req, res, next) {
  try {
    const [students, links, users, userRoles, roles] = await Promise.all([
      collection("students").find({}).sort({ last_name: 1, first_name: 1, id: 1 }).toArray(),
      collection("student_account_links").find({}).toArray(),
      collection("users").find({}).toArray(),
      collection("user_roles").find({}).toArray(),
      collection("roles").find({ name: "student" }).toArray(),
    ]);
    const userById = new Map(users.map((row) => [row.id, row]));
    const linkedUserByStudent = new Map(links.map((row) => [row.student_id, row.user_id]));
    const linkedStudentByUser = new Map(links.map((row) => [row.user_id, row.student_id]));
    const studentRoleIds = new Set(roles.map((row) => row.id));
    const studentRoleUserIds = new Set(
      userRoles.filter((row) => studentRoleIds.has(row.role_id)).map((row) => row.user_id),
    );
    return res.json({
      students: students.map((student) => {
        const userId = linkedUserByStudent.get(student.id);
        const user = userById.get(userId);
        return {
          id: student.id,
          admissionNumber: student.admission_number,
          firstName: student.first_name,
          lastName: student.last_name,
          userId: userId ?? null,
          accountName: user?.full_name ?? null,
          accountEmail: user?.email ?? null,
        };
      }),
      accounts: users
        .filter((user) => user.is_active && studentRoleUserIds.has(user.id))
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((user) => ({
          id: user.id,
          fullName: user.full_name,
          email: user.email,
          linkedStudentId: linkedStudentByUser.get(user.id) ?? null,
        })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function linkStudentAccount(req, res, next) {
  try {
    const studentId = Number(req.params.studentId);
    const userId = req.body?.userId === null ? null : Number(req.body?.userId);
    if (
      !Number.isInteger(studentId) ||
      studentId <= 0 ||
      (userId !== null && (!Number.isInteger(userId) || userId <= 0))
    ) {
      return res.status(400).json({ message: "Select a valid student and student account." });
    }
    const student = await collection("students").findOne({ id: studentId });
    if (!student) return res.status(404).json({ message: "Student record not found." });
    if (userId !== null) {
      const user = await collection("users").findOne({ id: userId, is_active: true });
      if (!user || !(await getRoles(userId)).includes("student")) {
        return res.status(400).json({ message: "Choose an active account with the student role." });
      }
      const existing = await collection("student_account_links").findOne({
        student_id: { $ne: studentId },
        user_id: userId,
      });
      if (existing)
        return res
          .status(409)
          .json({ message: "That account is already linked to another student." });
      const link = await collection("student_account_links").findOne({ student_id: studentId });
      const id = link?.id ?? (await nextId("student_account_links"));
      await collection("student_account_links").updateOne(
        { student_id: studentId },
        {
          $set: { user_id: userId, linked_by: req.auth.userId, linked_at: new Date() },
          $setOnInsert: { _id: id, id, student_id: studentId },
        },
        { upsert: true },
      );
    } else {
      await collection("student_account_links").deleteOne({ student_id: studentId });
    }
    await writeAudit({
      userId: req.auth.userId,
      action: userId === null ? "student_account_unlinked" : "student_account_linked",
      entityType: "student",
      entityId: studentId,
      details: { studentUserId: userId },
      ipAddress: req.ip,
    });
    return res.json({
      message: userId === null ? "Student account unlinked." : "Student account linked.",
    });
  } catch (error) {
    if (error.code === 11000)
      return res
        .status(409)
        .json({ message: "That account is already linked to another student." });
    return next(error);
  }
}
