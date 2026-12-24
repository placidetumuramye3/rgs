const API_BASE_URL = (import.meta.env["VITE_BACKEND_API_URL"] || "http://localhost:5000").replace(
  /\/$/,
  "",
);

const TOKEN_KEY = "ruhuha_school_access_token";

export type BackendUser = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  roles: string[];
};

export type AdminOverview = {
  month: string;
  stats: {
    students: number;
    teachers: number;
    guardians: number;
    earnings: number;
    expenses: number;
  };
  finance: { month: string; earnings: number; expenses: number }[];
  studentsByStatus: { name: string; value: number }[];
  events: { id: number; title: string; venue: string | null; startsAt: string }[];
  notices: { id: number; title: string; excerpt: string | null; publishedAt: string | null }[];
};

export type SchoolSettings = {
  school_name: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  motto: string | null;
  mission: string | null;
  academic_year: string | null;
  academic_year_start: string | null;
  academic_year_end: string | null;
  website_url: string | null;
};

export type PublishedResultTerms = {
  terms: { termId: number; termName: string; academicYearId: number; academicYear: string }[];
};

export type StudentResults = {
  student: { fullName: string; code: string };
  enrollment: { className: string; academicYear: string; term: string };
  results: {
    examination: string;
    subject: string;
    score: number;
    maxMarks: number;
    percentage: number;
    grade: string | null;
    gradeDescription: string | null;
    remarks: string | null;
  }[];
  rankingEnabled: boolean;
};

export type AppealMarkOption = {
  markId: number;
  examinationId: number;
  examination: string;
  termName: string;
  academicYear: string;
  className: string;
  subject: string;
  score: number;
  maxMarks: number;
  opensAt: string;
  closesAt: string;
};

export type PublicAppealWindow = {
  id: number;
  examinationId: number;
  examination: string;
  termName: string;
  academicYear: string;
  opensAt: string;
  closesAt: string;
  status: "upcoming" | "open" | "closed";
};

export type MarkAppeal = {
  id: number;
  status: "teacher_review" | "admin_review" | "approved" | "rejected";
  reason: string;
  teacherResponse: string | null;
  decisionNote: string | null;
  submittedAt: string;
  teacherRespondedAt: string | null;
  decidedAt: string | null;
  studentId: number;
  studentName: string;
  studentCode: string | null;
  examination: string;
  termName: string;
  academicYear: string;
  subject: string;
  score: number;
  maxMarks: number;
  className: string;
  assignedTeacher: string | null;
};

export function getPublishedResultTerms(code: string) {
  return apiRequest<PublishedResultTerms>("/api/results/lookup/terms", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function getStudentResults(code: string, termId: number) {
  return apiRequest<StudentResults>("/api/results/lookup", {
    method: "POST",
    body: JSON.stringify({ code, termId }),
  });
}

function schoolRequest<T>(token: string, path: string, init: RequestInit = {}) {
  return apiRequest<T>(`/api/school${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  });
}

export type SchoolModuleData = Record<string, unknown>;
export function getAcademicsWorkspace(token: string) {
  return schoolRequest<SchoolModuleData>(token, "/academics");
}
export function createSchoolClass(
  token: string,
  schoolClass: { name: string; section?: string; level: string; smdsCodeSegment: string },
) {
  return schoolRequest<{ id: number; message: string }>(token, "/academics/classes", {
    method: "POST",
    body: JSON.stringify(schoolClass),
  });
}
export function getLibraryWorkspace(token: string) {
  return schoolRequest<SchoolModuleData>(token, "/library");
}
export function addLibraryBook(token: string, book: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/library/books", {
    method: "POST",
    body: JSON.stringify(book),
  });
}
export function issueLibraryBook(token: string, loan: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/library/loans", {
    method: "POST",
    body: JSON.stringify(loan),
  });
}
export function returnLibraryBook(token: string, id: number) {
  return schoolRequest<{ message: string }>(token, `/library/loans/${id}/return`, {
    method: "PATCH",
  });
}
export function getFeesWorkspace(token: string) {
  return schoolRequest<SchoolModuleData>(token, "/fees");
}
export function recordFeePayment(token: string, payment: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/fees/payments", {
    method: "POST",
    body: JSON.stringify(payment),
  });
}
export function getHostelWorkspace(token: string) {
  return schoolRequest<SchoolModuleData>(token, "/hostel");
}
export function addHostelAllocation(token: string, allocation: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/hostel/allocations", {
    method: "POST",
    body: JSON.stringify(allocation),
  });
}
export function endHostelAllocationRequest(token: string, id: number) {
  return schoolRequest<{ message: string }>(token, `/hostel/allocations/${id}/end`, {
    method: "PATCH",
  });
}
export function addHostelWelfare(token: string, record: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/hostel/welfare", {
    method: "POST",
    body: JSON.stringify(record),
  });
}
export function getExpensesWorkspace(token: string) {
  return schoolRequest<SchoolModuleData>(token, "/expenses");
}
export function addExpense(token: string, expense: SchoolModuleData) {
  return schoolRequest<{ message: string }>(token, "/expenses", {
    method: "POST",
    body: JSON.stringify(expense),
  });
}

export function getOwnResultTerms(token: string) {
  return apiRequest<PublishedResultTerms>("/api/results/me/terms", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getOwnResults(token: string, termId: number) {
  return apiRequest<StudentResults>(`/api/results/me/results?termId=${termId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getPublicAppealWindows() {
  return apiRequest<{ windows: PublicAppealWindow[] }>("/api/results/appeal-windows");
}

export function getPublicAppealOptions(code: string, pin: string) {
  return apiRequest<{ marks: AppealMarkOption[] }>("/api/results/appeals/lookup", {
    method: "POST",
    body: JSON.stringify({ code, pin }),
  });
}

export function submitPublicMarkAppeal(code: string, pin: string, markId: number, reason: string) {
  return apiRequest<{ message: string }>("/api/results/appeals", {
    method: "POST",
    body: JSON.stringify({ code, pin, markId, reason }),
  });
}

export function getOwnAppealOptions(token: string) {
  return apiRequest<{ marks: AppealMarkOption[] }>("/api/results/me/appeal-options", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function submitOwnMarkAppeal(token: string, markId: number, reason: string) {
  return apiRequest<{ message: string }>("/api/results/me/appeals", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ markId, reason }),
  });
}

export function getStudentAccountLinks(token: string) {
  return apiRequest<{
    students: {
      id: number;
      admissionNumber: string;
      firstName: string;
      lastName: string;
      userId: number | null;
      accountName: string | null;
      accountEmail: string | null;
    }[];
    accounts: { id: number; fullName: string; email: string; linkedStudentId: number | null }[];
  }>("/api/results/student-account-links", { headers: { Authorization: `Bearer ${token}` } });
}

export function linkStudentAccount(token: string, studentId: number, userId: number | null) {
  return apiRequest<{ message: string }>(`/api/results/students/${studentId}/account`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  });
}

export type AppealWindowConfiguration = {
  examinations: {
    examinationId: number;
    examination: string;
    termName: string;
    academicYear: string;
    windowId: number | null;
    opensAt: string | null;
    closesAt: string | null;
  }[];
};

export function getAppealWindowConfiguration(token: string) {
  return apiRequest<AppealWindowConfiguration>("/api/results/appeal-window-configuration", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function saveAppealWindow(
  token: string,
  examinationId: number,
  opensAt: string,
  closesAt: string,
) {
  return apiRequest<{ message: string }>(`/api/results/appeal-windows/${examinationId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ opensAt, closesAt }),
  });
}

export function listMarkAppeals(token: string) {
  return apiRequest<{ appeals: MarkAppeal[] }>("/api/results/appeals", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function respondToMarkAppeal(token: string, id: number, response: string) {
  return apiRequest<{ message: string }>(`/api/results/appeals/${id}/teacher-response`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ response }),
  });
}

export function decideMarkAppeal(
  token: string,
  id: number,
  decision: "approved" | "rejected",
  note: string,
) {
  return apiRequest<{ message: string }>(`/api/results/appeals/${id}/decision`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ decision, note }),
  });
}

export function getGuardianChildren(token: string) {
  return apiRequest<{
    children: { id: number; firstName: string; lastName: string; smdsCode: string | null }[];
  }>("/api/results/children", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getGuardianChildTerms(token: string, studentId: number) {
  return apiRequest<PublishedResultTerms>(`/api/results/children/${studentId}/terms`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getGuardianChildResults(token: string, studentId: number, termId: number) {
  return apiRequest<StudentResults>(`/api/results/children/${studentId}/results?termId=${termId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type MarkSubmission = {
  id: number;
  status: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  teacher: string;
  classId: number;
  className: string;
  subjectName: string;
  examination: string;
  termId: number;
  termName: string;
  academicYear: string;
  markedStudents: number;
  enrolledStudents: number;
};

export function listMarkSubmissions(token: string) {
  return apiRequest<{ submissions: MarkSubmission[] }>("/api/results/submissions", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function reviewMarkSubmission(
  token: string,
  id: number,
  status: "approved" | "rejected",
  note = "",
) {
  return apiRequest<{ message: string; status: string }>(`/api/results/submissions/${id}/review`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status, note }),
  });
}

export function reopenPublishedCorrection(token: string, id: number, reason: string) {
  return apiRequest<{ message: string }>(`/api/results/submissions/${id}/correction`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
}

export function publishClassTermResults(token: string, classId: number, termId: number) {
  return apiRequest<{ message: string; examSubjects: number }>("/api/results/publications", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ classId, termId }),
  });
}

export type ResultsConfiguration = {
  classes: { id: number; name: string; smdsCodeSegment: string | null }[];
  academicYears: { id: number; name: string; startDate: string; isCurrent: number }[];
  examSubjects: {
    id: number;
    examination: string;
    termName: string;
    academicYear: string;
    className: string;
    subjectName: string;
  }[];
  guardians: { id: number; fullName: string; userId: number | null }[];
  parentUsers: { id: number; fullName: string; email: string }[];
};

export function getResultsConfiguration(token: string) {
  return apiRequest<ResultsConfiguration>("/api/results/configuration", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function saveClassCodeSegment(token: string, classId: number, segment: string) {
  return apiRequest<{ message: string }>(`/api/results/classes/${classId}/code-segment`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ segment }),
  });
}

export function linkGuardianAccount(token: string, guardianId: number, userId: number | null) {
  return apiRequest<{ message: string }>(`/api/results/guardians/${guardianId}/account`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ userId }),
  });
}

export function saveGradingBands(
  token: string,
  academicYearId: number,
  bands: { grade: string; description: string; minimumPercent: number; maximumPercent: number }[],
) {
  return apiRequest<{ message: string }>("/api/results/academic-years/grading-bands", {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ academicYearId, bands }),
  });
}

export function saveExamComponents(
  token: string,
  examSubjectId: number,
  components: { name: string; maxMarks: number; weightPercent: number }[],
) {
  return apiRequest<{ message: string }>(`/api/results/exam-subjects/${examSubjectId}/components`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ components }),
  });
}

export function registerStudent(
  token: string,
  student: {
    firstName: string;
    lastName: string;
    gender: "male" | "female" | "other";
    admissionDate: string;
    dateOfBirth?: string;
    academicYearId: number;
    classId: number;
  },
) {
  return apiRequest<{
    message: string;
    studentId: number;
    admissionNumber: string;
    smdsCode: string;
    pin: string;
  }>("/api/results/students", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(student),
  });
}

export type ManagedUser = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt?: string;
  roles: string[];
};

export type AssignableRole = { name: string; description: string | null };

type ApiError = { message?: string };

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the school API. Make sure the backend is running.");
  }

  const body = (await response.json().catch(() => ({}))) as ApiError;
  if (!response.ok) {
    throw new Error(body.message || "The request could not be completed.");
  }
  return body as T;
}

export async function loginWithBackend(email: string, password: string) {
  return apiRequest<{ token: string; user: BackendUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getBackendToken() {
  return typeof window === "undefined" ? null : window.sessionStorage.getItem(TOKEN_KEY);
}

export function saveBackendToken(token: string) {
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearBackendToken() {
  if (typeof window !== "undefined") window.sessionStorage.removeItem(TOKEN_KEY);
}

export async function getBackendUser(token: string) {
  const response = await apiRequest<{ user: BackendUser }>("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.user;
}

export async function logoutFromBackend(token: string) {
  return apiRequest<{ message: string }>("/api/auth/logout", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getAdminOverview(token: string, month: string) {
  return apiRequest<AdminOverview>(`/api/dashboard/overview?month=${encodeURIComponent(month)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function getSchoolSettings(token: string) {
  const response = await apiRequest<{ settings: SchoolSettings }>("/api/school-settings", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.settings;
}

export async function saveSchoolSettings(token: string, settings: SchoolSettings) {
  const response = await apiRequest<{ settings: SchoolSettings; message: string }>(
    "/api/school-settings",
    {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify(settings),
    },
  );
  return response;
}

export function getManagedUsers(token: string) {
  return apiRequest<{ users: ManagedUser[]; roles: AssignableRole[] }>("/api/users", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createManagedUser(
  token: string,
  user: { fullName: string; email: string; phone: string; password: string; role: string },
) {
  return apiRequest<{ user: ManagedUser; message: string }>("/api/users", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(user),
  });
}

// ---------------------------------------------------------------------------
// Teacher dashboard
// ---------------------------------------------------------------------------

export type TeacherOverview = {
  profile: {
    fullName: string;
    email: string;
    employeeNumber: string;
    jobTitle: string;
    department: string | null;
    status: string;
  } | null;
  stats: { classes: number; subjects: number; students: number; pendingMarks: number };
  myClasses: {
    classSubjectId: number;
    className: string;
    classLevel: string | null;
    subjectName: string;
    submissionStatus: "draft" | "submitted" | "approved" | "rejected" | "published";
    subjectCode: string;
    academicYear: string;
  }[];
  todaySchedule: { className: string; subjectName: string }[];
  upcoming: { id: number; title: string; venue: string | null; startsAt: string }[];
};

export type AttendanceStudent = {
  id: number;
  admissionNumber: string;
  fullName: string;
  gender: string;
  status?: "present" | "absent" | "late" | "excused";
  note?: string;
};

export type AttendanceData = {
  classSubject: { id: number; className: string; subjectName: string; yearName: string };
  roster: AttendanceStudent[];
  sessions: { id: number; sessionDate: string; sessionName: string }[];
  records: { sessionId: number; studentId: number; status: string; note: string | null }[];
};

export type Examination = {
  id: number;
  name: string;
  examType: string | null;
  startDate: string | null;
  endDate: string | null;
  termName: string;
  yearName: string;
};

export type ExamRoster = {
  examSubject: {
    id: number;
    maxMarks: number;
    className: string;
    subjectName: string;
    components: { id: number; name: string; maxMarks: number; weightPercent: number }[];
  };
  students: {
    id: number;
    enrollmentId: number;
    admissionNumber: string;
    fullName: string;
    score: number | null;
    remarks: string | null;
    componentScores: Record<number, number>;
  }[];
};

export type HomeworkItem = {
  id: number;
  classSubjectId: number;
  title: string;
  description: string | null;
  dueDate: string;
  createdAt: string;
  className: string;
  subjectName: string;
};

export type TeacherNotice = {
  id: number;
  title: string;
  excerpt: string | null;
  publishedAt: string | null;
};
export type SchoolEvent = {
  id: number;
  title: string;
  venue: string | null;
  startsAt: string;
  status: string;
};

export type TeacherMessage = {
  id: number;
  subject: string;
  body: string;
  createdAt: string;
  senderName: string;
  senderId: number;
  recipientName: string;
  recipientId: number;
};

const authed = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

export function getTeacherOverview(token: string) {
  return apiRequest<TeacherOverview>("/api/teacher/overview", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getMyClasses(token: string) {
  return apiRequest<{
    classes: {
      classSubjectId: number;
      className: string;
      classLevel: string | null;
      subjectName: string;
      subjectCode: string;
      academicYearName: string;
      isCurrentYear: number;
    }[];
  }>("/api/teacher/classes", { headers: { Authorization: `Bearer ${token}` } });
}

export function getAttendanceForClass(token: string, classSubjectId: number) {
  return apiRequest<AttendanceData>(`/api/teacher/attendance?classSubjectId=${classSubjectId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function saveAttendance(
  token: string,
  payload: {
    classSubjectId: number;
    date: string;
    sessionName: string;
    entries: { studentId: number; status: string; note?: string }[];
  },
) {
  return apiRequest<{ message: string; sessionId: number }>("/api/teacher/attendance", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function getExaminations(token: string) {
  return apiRequest<{ examinations: Examination[] }>("/api/teacher/examinations", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getExamRoster(token: string, examinationId: number, classSubjectId: number) {
  return apiRequest<ExamRoster>(
    `/api/teacher/marks?examinationId=${examinationId}&classSubjectId=${classSubjectId}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}

export function saveMarks(
  token: string,
  payload: {
    examSubjectId: number;
    submit?: boolean;
    entries: {
      studentId: number;
      score: number | null;
      componentScores?: Record<number, number>;
      remarks?: string | null;
    }[];
  },
) {
  return apiRequest<{ message: string; status: "draft" | "submitted" }>("/api/teacher/marks", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function listHomework(token: string) {
  return apiRequest<{ homework: HomeworkItem[] }>("/api/teacher/homework", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function createHomework(
  token: string,
  payload: { classSubjectId: number; title: string; description?: string | null; dueDate: string },
) {
  return apiRequest<{ message: string; id: number }>("/api/teacher/homework", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function updateHomework(
  token: string,
  id: number,
  payload: {
    title?: string;
    description?: string | null;
    dueDate?: string;
    classSubjectId?: number;
  },
) {
  return apiRequest<{ message: string }>(`/api/teacher/homework/${id}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function deleteHomework(token: string, id: number) {
  return apiRequest<{ message: string }>(`/api/teacher/homework/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function listTeacherNotices(token: string) {
  return apiRequest<{ notices: TeacherNotice[] }>("/api/teacher/notices", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function listTeacherEvents(token: string) {
  return apiRequest<{ events: SchoolEvent[] }>("/api/teacher/events", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function getTeacherProfile(token: string) {
  return apiRequest<{
    profile: {
      fullName: string;
      email: string;
      phone: string | null;
      employeeNumber: string;
      jobTitle: string;
      department: string | null;
      status: string;
      hireDate: string | null;
    };
  }>("/api/teacher/profile", { headers: { Authorization: `Bearer ${token}` } });
}

export function listTeacherMessages(token: string) {
  return apiRequest<{ messages: TeacherMessage[] }>("/api/teacher/messages", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function sendTeacherMessage(
  token: string,
  payload: { recipientId: number; subject: string; body: string },
) {
  return apiRequest<{ message: string; id: number }>("/api/teacher/messages", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
