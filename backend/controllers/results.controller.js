import bcrypt from "bcryptjs";
import { collection, nextId, writeAudit } from "../config/mongo-store.js";

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);
const byId = (name, id) => collection(name).findOne({ id: number(id) });
const currentEnrollment = async (studentId) =>
  collection("student_enrollments").findOne({
    student_id: number(studentId),
    status: { $in: ["active", "completed"] },
  });

async function studentByCode(code, pin) {
  const student = await collection("students").findOne({
    smds_code: String(code || "")
      .trim()
      .toUpperCase(),
  });
  if (
    !student?.result_pin_hash ||
    !(await bcrypt.compare(String(pin || ""), student.result_pin_hash))
  )
    return null;
  return student;
}

async function publishedResults(studentId, termId) {
  const enrollment = await currentEnrollment(studentId);
  if (!enrollment) return null;
  const term = await byId("terms", termId);
  if (!term) return null;
  const publication = await collection("class_term_publications").findOne({
    class_id: enrollment.class_id,
    term_id: term.id,
    status: "published",
  });
  if (!publication) return null;
  const examSubjects = await collection("exam_subjects").find({ term_id: term.id }).toArray();
  const ids = examSubjects.map((row) => row.id);
  const marks = await collection("marks")
    .find({ student_id: number(studentId), exam_subject_id: { $in: ids } })
    .toArray();
  const subjectIds = [...new Set(examSubjects.map((row) => row.subject_id))];
  const subjects = await collection("subjects")
    .find({ id: { $in: subjectIds } })
    .toArray();
  const subjectMap = new Map(subjects.map((row) => [row.id, row]));
  const markMap = new Map(marks.map((row) => [row.exam_subject_id, row]));
  return {
    term,
    publication,
    results: examSubjects.map((examSubject) => ({
      ...examSubject,
      subject: subjectMap.get(examSubject.subject_id) ?? null,
      mark: markMap.get(examSubject.id) ?? null,
    })),
  };
}

export async function verifyStudentCode(code, pin) {
  return studentByCode(code, pin);
}

export async function getPublishedTermOptions(req, res) {
  const student = await verifyStudentCode(req.body?.code, req.body?.pin);
  if (!student) return res.status(401).json({ message: "The student code or PIN is invalid." });
  const enrollment = await currentEnrollment(student.id);
  if (!enrollment) return res.json({ terms: [] });
  const publications = await collection("class_term_publications")
    .find({ class_id: enrollment.class_id, status: "published" })
    .toArray();
  const ids = publications.map((item) => item.term_id);
  const terms = await collection("terms")
    .find({ id: { $in: ids } })
    .sort({ id: -1 })
    .toArray();
  return res.json({ terms });
}

export async function getStudentResults(req, res) {
  const student = await verifyStudentCode(req.body?.code, req.body?.pin);
  if (!student) return res.status(401).json({ message: "The student code or PIN is invalid." });
  const results = await publishedResults(student.id, req.body?.termId ?? req.body?.term_id);
  if (!results) return res.status(404).json({ message: "Published results were not found." });
  return res.json({
    student: {
      id: student.id,
      name: `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim(),
      smds_code: student.smds_code,
    },
    ...results,
  });
}

export async function getGuardianChildren(req, res) {
  const link = await collection("guardian_account_links").findOne({ user_id: req.auth.userId });
  const guardian = link
    ? null
    : await collection("guardians").findOne({ user_id: req.auth.userId });
  const guardianId = link?.guardian_id ?? guardian?.id;
  if (!guardianId) return res.json({ children: [] });
  const relations = await collection("student_guardians")
    .find({ guardian_id: guardianId, status: "active" })
    .toArray();
  const children = await collection("students")
    .find({ id: { $in: relations.map((row) => row.student_id) } })
    .toArray();
  return res.json({
    children: children.map(({ id, first_name, last_name, smds_code }) => ({
      id,
      first_name,
      last_name,
      smds_code,
    })),
  });
}

async function authorizedChild(req, studentId) {
  const { children } = await getChildrenForUser(req.auth.userId);
  return children.some((child) => child.id === number(studentId));
}
async function getChildrenForUser(userId) {
  const link = await collection("guardian_account_links").findOne({ user_id: userId });
  const guardian = link ? null : await collection("guardians").findOne({ user_id: userId });
  const guardianId = link?.guardian_id ?? guardian?.id;
  if (!guardianId) return { children: [] };
  const rels = await collection("student_guardians")
    .find({ guardian_id: guardianId, status: "active" })
    .toArray();
  return {
    children: await collection("students")
      .find({ id: { $in: rels.map((row) => row.student_id) } })
      .toArray(),
  };
}

export async function getGuardianChildTerms(req, res) {
  if (!(await authorizedChild(req, req.params.studentId)))
    return res.status(404).json({ message: "Student not found for this account." });
  const enrollment = await currentEnrollment(req.params.studentId);
  const publications = enrollment
    ? await collection("class_term_publications")
        .find({ class_id: enrollment.class_id, status: "published" })
        .toArray()
    : [];
  const terms = await collection("terms")
    .find({ id: { $in: publications.map((row) => row.term_id) } })
    .sort({ id: -1 })
    .toArray();
  return res.json({ terms });
}

export async function getGuardianChildResults(req, res) {
  if (!(await authorizedChild(req, req.params.studentId)))
    return res.status(404).json({ message: "Student not found for this account." });
  const results = await publishedResults(
    req.params.studentId,
    req.query.termId ?? req.query.term_id,
  );
  if (!results) return res.status(404).json({ message: "Published results were not found." });
  return res.json(results);
}

export async function issueStudentCredentials(req, res) {
  const student = await byId("students", req.params.studentId);
  if (!student) return res.status(404).json({ message: "Student not found." });
  const pin = String(req.body?.pin ?? Math.floor(100000 + Math.random() * 900000));
  if (!/^\d{4,12}$/.test(pin))
    return res.status(400).json({ message: "PIN must contain 4 to 12 digits." });
  await collection("students").updateOne(
    { id: student.id },
    { $set: { result_pin_hash: await bcrypt.hash(pin, 12), updated_at: new Date() } },
  );
  await writeAudit({
    userId: req.auth.userId,
    action: "student_result_credentials_issued",
    entityType: "student",
    entityId: student.id,
    ipAddress: req.ip,
  });
  return res.json({ studentId: student.id, code: student.smds_code, pin });
}

export async function registerStudent(req, res) {
  const body = req.body ?? {};
  if (!body.first_name?.trim() || !body.last_name?.trim())
    return res.status(400).json({ message: "First and last name are required." });
  const id = await nextId("students");
  const student = {
    ...body,
    id,
    first_name: body.first_name.trim(),
    last_name: body.last_name.trim(),
    status: body.status ?? "active",
    created_at: new Date(),
    updated_at: new Date(),
  };
  delete student._id;
  await collection("students").insertOne({ _id: id, ...student });
  if (body.class_id) {
    const enrollmentId = await nextId("student_enrollments");
    await collection("student_enrollments").insertOne({
      _id: enrollmentId,
      id: enrollmentId,
      student_id: id,
      class_id: number(body.class_id),
      academic_year_id: number(body.academic_year_id),
      enrolled_on: new Date(),
      status: "active",
    });
  }
  await writeAudit({
    userId: req.auth.userId,
    action: "student_registered",
    entityType: "student",
    entityId: id,
    ipAddress: req.ip,
  });
  return res.status(201).json({ student });
}

export async function saveGradingBands(req, res) {
  const yearId = number(req.body?.academic_year_id);
  const bands = req.body?.bands;
  if (!yearId || !Array.isArray(bands))
    return res.status(400).json({ message: "Academic year and grading bands are required." });
  const target = collection("grading_bands");
  for (const band of bands) {
    if (
      !band.grade ||
      !Number.isFinite(Number(band.min_score)) ||
      !Number.isFinite(Number(band.max_score))
    )
      return res
        .status(400)
        .json({ message: "Each grading band needs a grade and numeric score range." });
    const existing = await target.findOne({ academic_year_id: yearId, grade: band.grade });
    const id = existing?.id ?? (await nextId("grading_bands"));
    await target.updateOne(
      { academic_year_id: yearId, grade: band.grade },
      {
        $set: {
          ...band,
          id,
          academic_year_id: yearId,
          min_score: Number(band.min_score),
          max_score: Number(band.max_score),
          updated_at: new Date(),
        },
        $setOnInsert: { _id: id },
      },
      { upsert: true },
    );
  }
  await writeAudit({
    userId: req.auth.userId,
    action: "grading_bands_saved",
    entityType: "academic_year",
    entityId: yearId,
    ipAddress: req.ip,
  });
  return res.json({ message: "Grading bands saved." });
}

export async function setClassCodeSegment(req, res) {
  const id = number(req.params.classId);
  const segment = String(req.body?.code_segment ?? "")
    .trim()
    .toUpperCase();
  if (!id || !segment)
    return res.status(400).json({ message: "A class and code segment are required." });
  const result = await collection("classes").updateOne(
    { id },
    { $set: { code_segment: segment, updated_at: new Date() } },
  );
  if (!result.matchedCount) return res.status(404).json({ message: "Class not found." });
  await writeAudit({
    userId: req.auth.userId,
    action: "class_code_segment_updated",
    entityType: "class",
    entityId: id,
    ipAddress: req.ip,
  });
  return res.json({ message: "Class code segment updated." });
}

export async function linkGuardianAccount(req, res) {
  const guardianId = number(req.params.guardianId);
  const userId = number(req.body?.user_id ?? req.body?.userId);
  if (!guardianId || !userId)
    return res.status(400).json({ message: "Guardian and user are required." });
  const ops = collection("guardian_account_links");
  await ops.updateOne(
    { guardian_id: guardianId },
    {
      $set: { user_id: userId, guardian_id: guardianId, updated_at: new Date() },
      $setOnInsert: { _id: guardianId },
    },
    { upsert: true },
  );
  await writeAudit({
    userId: req.auth.userId,
    action: "guardian_account_linked",
    entityType: "guardian",
    entityId: guardianId,
    ipAddress: req.ip,
  });
  return res.json({ message: "Guardian account linked." });
}

export async function setExamComponents(req, res) {
  const examSubjectId = number(req.params.examSubjectId);
  const components = req.body?.components;
  if (!examSubjectId || !Array.isArray(components))
    return res.status(400).json({ message: "Exam subject and components are required." });
  const target = collection("exam_subject_components");
  for (const [index, component] of components.entries()) {
    const id = number(component.id) ?? (await nextId("exam_subject_components"));
    await target.updateOne(
      { id },
      {
        $set: {
          ...component,
          id,
          exam_subject_id: examSubjectId,
          max_score: Number(component.max_score),
          weight: Number(component.weight ?? 1),
          sort_order: index,
          updated_at: new Date(),
        },
        $setOnInsert: { _id: id },
      },
      { upsert: true },
    );
  }
  await writeAudit({
    userId: req.auth.userId,
    action: "exam_components_saved",
    entityType: "exam_subject",
    entityId: examSubjectId,
    ipAddress: req.ip,
  });
  return res.json({ message: "Exam components saved." });
}

export async function listMarkSubmissions(_req, res) {
  const submissions = await collection("mark_submissions")
    .find({})
    .sort({ submitted_at: -1 })
    .limit(500)
    .toArray();
  return res.json({ submissions });
}
export async function reviewMarkSubmission(req, res) {
  const id = number(req.params.id);
  const status = req.body?.status;
  if (!["approved", "rejected"].includes(status))
    return res.status(400).json({ message: "Status must be approved or rejected." });
  const result = await collection("mark_submissions").updateOne(
    { id },
    {
      $set: {
        status,
        reviewed_by: req.auth.userId,
        reviewed_at: new Date(),
        review_note: req.body?.review_note ?? null,
      },
    },
  );
  if (!result.matchedCount) return res.status(404).json({ message: "Submission not found." });
  await writeAudit({
    userId: req.auth.userId,
    action: "mark_submission_reviewed",
    entityType: "mark_submission",
    entityId: id,
    ipAddress: req.ip,
  });
  return res.json({ message: "Submission reviewed." });
}
export async function reopenPublishedCorrection(req, res) {
  const id = number(req.params.id);
  const submission = await collection("mark_submissions").findOne({ id });
  if (!submission) return res.status(404).json({ message: "Submission not found." });
  await collection("mark_submissions").updateOne(
    { id },
    {
      $set: {
        status: "correction_requested",
        reviewed_by: req.auth.userId,
        reviewed_at: new Date(),
        review_note: req.body?.reason ?? null,
      },
    },
  );
  await writeAudit({
    userId: req.auth.userId,
    action: "published_mark_correction_reopened",
    entityType: "mark_submission",
    entityId: id,
    ipAddress: req.ip,
  });
  return res.json({ message: "Correction window reopened." });
}
export async function publishClassTermResults(req, res) {
  const classId = number(req.body?.class_id);
  const termId = number(req.body?.term_id);
  if (!classId || !termId) return res.status(400).json({ message: "Class and term are required." });
  const id = await nextId("class_term_publications");
  await collection("class_term_publications").updateOne(
    { class_id: classId, term_id: termId },
    {
      $set: {
        status: "published",
        published_by: req.auth.userId,
        published_at: new Date(),
        updated_at: new Date(),
      },
      $setOnInsert: { id, _id: id },
    },
    { upsert: true },
  );
  await writeAudit({
    userId: req.auth.userId,
    action: "class_term_results_published",
    entityType: "class_term",
    entityId: `${classId}:${termId}`,
    ipAddress: req.ip,
  });
  return res.json({ message: "Results published." });
}

export async function getResultsConfiguration(_req, res) {
  const [years, terms, classes, bands] = await Promise.all([
    collection("academic_years").find({}).sort({ id: -1 }).toArray(),
    collection("terms").find({}).sort({ id: -1 }).toArray(),
    collection("classes").find({}).sort({ name: 1 }).toArray(),
    collection("grading_bands").find({}).toArray(),
  ]);
  return res.json({ academicYears: years, terms, classes, gradingBands: bands });
}
