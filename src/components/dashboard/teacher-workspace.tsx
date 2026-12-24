import { Localized } from "@/lib/i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Loader2,
  MessageSquare,
  Megaphone,
  NotebookPen,
  Plus,
  Save,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  type AttendanceData,
  type ExamRoster,
  type Examination,
  type HomeworkItem,
  type SchoolEvent,
  type TeacherMessage,
  type TeacherNotice,
  type TeacherOverview,
  createHomework,
  deleteHomework,
  getAttendanceForClass,
  getExamRoster,
  getExaminations,
  getTeacherOverview,
  listHomework,
  listTeacherEvents,
  listTeacherMessages,
  listTeacherNotices,
  saveAttendance,
  saveMarks,
  sendTeacherMessage,
} from "@/lib/backend-api";

const statusTone: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-600",
  on_leave: "bg-amber-50 text-amber-600",
  inactive: "bg-slate-100 text-slate-500",
};

type Feedback = { tone: "ok" | "error"; text: string } | null;

function Banner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <Localized>
      <div
        role="status"
        className={`rounded-2xl border px-4 py-3 text-sm font-medium ${feedback.tone === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}
      >
        {feedback.text}
      </div>
    </Localized>
  );
}

function Card({
  title,
  subtitle,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  icon: typeof BookOpen;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Localized>
      <article
        className={`min-w-0 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50 ${className}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-1 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-500">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <div className="mt-4">{children}</div>
      </article>
    </Localized>
  );
}

function TeacherHome({
  overview,
  loading,
  error,
}: {
  overview: TeacherOverview | null;
  loading: boolean;
  error: string;
}) {
  const initials = (overview?.profile?.fullName ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const stats = [
    {
      label: "My classes",
      value: overview?.stats.classes ?? 0,
      icon: BookOpen,
      tone: "from-rose-500 to-fuchsia-600",
    },
    {
      label: "My subjects",
      value: overview?.stats.subjects ?? 0,
      icon: GraduationCap,
      tone: "from-blue-500 to-indigo-600",
    },
    {
      label: "My students",
      value: overview?.stats.students ?? 0,
      icon: Users,
      tone: "from-emerald-500 to-teal-600",
    },
    {
      label: "Pending marks",
      value: overview?.stats.pendingMarks ?? 0,
      icon: FileText,
      tone: "from-amber-500 to-orange-500",
    },
  ];

  return (
    <Localized>
      <>
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            Could not load your dashboard: {error}
          </div>
        )}

        <section className="rounded-3xl bg-gradient-to-r from-fuchsia-600 via-rose-500 to-orange-400 p-6 text-white shadow-lg shadow-rose-300/40">
          <div className="flex flex-wrap items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-lg font-black">
              {initials || <GraduationCap className="h-7 w-7" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-white/80">
                Teacher dashboard
              </p>
              <h2 className="mt-0.5 truncate text-2xl font-extrabold tracking-tight">
                {overview?.profile ? `Welcome, ${overview.profile.fullName}` : "Welcome"}
              </h2>
              <p className="mt-1 text-sm text-white/85">
                {overview?.profile
                  ? `${overview.profile.jobTitle}${overview.profile.department ? ` · ${overview.profile.department}` : ""} · ${overview.profile.employeeNumber}`
                  : "Your teaching workspace"}
              </p>
            </div>
            {overview?.profile && (
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${statusTone[overview.profile.status] ?? "bg-white/20 text-white"}`}
              >
                {overview.profile.status.replaceAll("_", " ")}
              </span>
            )}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-label="Teaching totals">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <article
              key={label}
              className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm shadow-slate-200/50"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-3xl font-extrabold tracking-tight text-slate-900">
                    {loading ? "—" : value.toLocaleString()}
                  </p>
                  <p className="mt-1.5 text-sm font-semibold text-slate-500">{label}</p>
                </div>
                <span
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white ${tone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
              </div>
            </article>
          ))}
        </section>

        <section className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
          <Card
            title="My classes & subjects"
            subtitle="Assigned for the current academic year"
            icon={BookOpen}
          >
            {loading ? (
              <p className="text-xs text-slate-400">Loading…</p>
            ) : overview?.myClasses.length ? (
              <ul className="space-y-2">
                {overview.myClasses.map((c) => (
                  <li
                    key={c.classSubjectId}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{c.className}</p>
                      <p className="truncate text-xs text-slate-500">
                        {c.subjectName} · {c.subjectCode}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-rose-600">
                      {c.classLevel || "Class"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">
                No classes have been assigned to you yet. Ask the school administrator.
              </p>
            )}
          </Card>

          <Card
            title="Upcoming school events"
            subtitle="Next scheduled activities"
            icon={CalendarDays}
          >
            {loading ? (
              <p className="text-xs text-slate-400">Loading…</p>
            ) : overview?.upcoming.length ? (
              <ul className="space-y-2">
                {overview.upcoming.map((event) => (
                  <li
                    key={event.id}
                    className="rounded-xl bg-gradient-to-r from-rose-50 to-fuchsia-50 px-4 py-2.5"
                  >
                    <p className="text-sm font-semibold text-rose-700">{event.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {event.venue || "School campus"} ·{" "}
                      {new Date(event.startsAt).toLocaleDateString("en", {
                        day: "numeric",
                        month: "short",
                      })}
                      ,{" "}
                      {new Date(event.startsAt).toLocaleTimeString("en", {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-400">No upcoming events.</p>
            )}
          </Card>
        </section>
      </>
    </Localized>
  );
}

function AttendanceSection({ token }: { token: string }) {
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  const [classSubjectId, setClassSubjectId] = useState("");
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sessionName, setSessionName] = useState("Morning");
  const [data, setData] = useState<AttendanceData | null>(null);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let active = true;
    getTeacherOverview(token)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const loadRoster = useCallback(
    async (id: number) => {
      setLoadingRoster(true);
      setFeedback(null);
      try {
        const result = await getAttendanceForClass(token, id);
        setData(result);
        const prefill: Record<number, string> = {};
        for (const student of result.roster) prefill[student.id] = "present";
        setMarks(prefill);
      } catch (error) {
        setFeedback({
          tone: "error",
          text: error instanceof Error ? error.message : "Could not load the class roster.",
        });
        setData(null);
      } finally {
        setLoadingRoster(false);
      }
    },
    [token],
  );

  async function save(submitForReview: boolean) {
    if (!data) return;
    setSaving(true);
    setFeedback(null);
    try {
      const entries = data.roster.map((student) => ({
        studentId: student.id,
        status: marks[student.id] ?? "present",
      }));
      const result = await saveAttendance(token, {
        classSubjectId: Number(classSubjectId),
        date: sessionDate,
        sessionName,
        entries,
      });
      setFeedback({ tone: "ok", text: result.message });
      await loadRoster(Number(classSubjectId));
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not save attendance.",
      });
    } finally {
      setSaving(false);
    }
  }

  const summary = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const value of Object.values(marks)) {
      if (value in counts) counts[value as keyof typeof counts] += 1;
    }
    return counts;
  }, [marks]);

  return (
    <Localized>
      <div className="space-y-5">
        <Card
          title="Record attendance"
          subtitle="Take attendance for one of your classes"
          icon={ClipboardCheck}
          className="!p-6"
        >
          <Banner feedback={feedback} />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Class & subject</Label>
              <Select
                value={classSubjectId}
                onValueChange={(value) => {
                  setClassSubjectId(value);
                  void loadRoster(Number(value));
                }}
              >
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue placeholder="Choose your class" />
                </SelectTrigger>
                <SelectContent>
                  {(overview?.myClasses ?? []).map((c) => (
                    <SelectItem key={c.classSubjectId} value={String(c.classSubjectId)}>
                      {c.className} — {c.subjectName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Date</Label>
              <Input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Session</Label>
              <Select value={sessionName} onValueChange={setSessionName}>
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Morning", "Midday", "Afternoon", "Evening"].map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loadingRoster && (
            <p className="mt-4 flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading roster…
            </p>
          )}

          {data && !loadingRoster && (
            <>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-600">
                  Present {summary.present}
                </span>
                <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-600">
                  Absent {summary.absent}
                </span>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-600">
                  Late {summary.late}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-500">
                  Excused {summary.excused}
                </span>
              </div>
              <div className="mt-4 max-h-[420px] overflow-y-auto rounded-2xl border border-slate-100">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold">Student</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Adm. no.</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.roster.map((student) => (
                      <tr key={student.id} className="border-t border-slate-100">
                        <td className="px-4 py-2.5 font-semibold text-slate-700">
                          {student.fullName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">{student.admissionNumber}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap gap-1.5">
                            {(["present", "absent", "late", "excused"] as const).map((status) => (
                              <button
                                key={status}
                                type="button"
                                onClick={() =>
                                  setMarks((prev) => ({ ...prev, [student.id]: status }))
                                }
                                className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize transition ${
                                  marks[student.id] === status
                                    ? status === "present"
                                      ? "bg-emerald-500 text-white"
                                      : status === "absent"
                                        ? "bg-rose-500 text-white"
                                        : status === "late"
                                          ? "bg-amber-500 text-white"
                                          : "bg-slate-600 text-white"
                                    : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                className="mt-4 rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
                onClick={() => void submit()}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}{" "}
                Save attendance
              </Button>
            </>
          )}
        </Card>
      </div>
    </Localized>
  );
}

function ExamsSection({ token }: { token: string }) {
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [myClasses, setMyClasses] = useState<TeacherOverview["myClasses"]>([]);
  const [examinationId, setExaminationId] = useState("");
  const [classSubjectId, setClassSubjectId] = useState("");
  const [roster, setRoster] = useState<ExamRoster | null>(null);
  const [scores, setScores] = useState<Record<number, string>>({});
  const [componentScores, setComponentScores] = useState<Record<number, Record<number, string>>>(
    {},
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let active = true;
    getExaminations(token)
      .then((data) => {
        if (active) setExaminations(data.examinations);
      })
      .catch(() => {});
    getTeacherOverview(token)
      .then((data) => {
        if (active) setMyClasses(data.myClasses);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  async function loadMarks() {
    if (!examinationId || !classSubjectId) return;
    setLoading(true);
    setFeedback(null);
    try {
      const result = await getExamRoster(token, Number(examinationId), Number(classSubjectId));
      setRoster(result);
      const prefill: Record<number, string> = {};
      for (const student of result.students)
        prefill[student.id] = student.score === null ? "" : String(student.score);
      setScores(prefill);
      const componentPrefill: Record<number, Record<number, string>> = {};
      for (const student of result.students) {
        componentPrefill[student.enrollmentId] = Object.fromEntries(
          result.examSubject.components.map((component) => [
            component.id,
            student.componentScores[component.id] === undefined
              ? ""
              : String(student.componentScores[component.id]),
          ]),
        );
      }
      setComponentScores(componentPrefill);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not load the marks sheet.",
      });
      setRoster(null);
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!roster) return;
    setSaving(true);
    setFeedback(null);
    try {
      const entries = roster.students.map((student) => {
        const raw = scores[student.id];
        const parsed = raw === undefined || raw.trim() === "" ? null : Number(raw);
        return {
          studentId: student.id,
          score: parsed !== null && Number.isFinite(parsed) ? parsed : null,
          ...(roster.examSubject.components.length > 0 && {
            componentScores: Object.fromEntries(
              roster.examSubject.components.map((component) => [
                component.id,
                Number(componentScores[student.enrollmentId]?.[component.id]),
              ]),
            ),
          }),
        };
      });
      const result = await saveMarks(token, {
        examSubjectId: roster.examSubject.id,
        entries,
        submit: submitForReview,
      });
      setFeedback({ tone: "ok", text: result.message });
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not save the marks.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Localized>
      <div className="space-y-5">
        <Card
          title="Enter examination marks"
          subtitle="Score sheets for your assigned classes"
          icon={FileText}
          className="!p-6"
        >
          <Banner feedback={feedback} />
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Examination</Label>
              <Select value={examinationId} onValueChange={setExaminationId}>
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue placeholder="Choose an exam" />
                </SelectTrigger>
                <SelectContent>
                  {examinations.map((exam) => (
                    <SelectItem key={exam.id} value={String(exam.id)}>
                      {exam.name} · {exam.termName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Class & subject</Label>
              <Select value={classSubjectId} onValueChange={setClassSubjectId}>
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue placeholder="Choose your class" />
                </SelectTrigger>
                <SelectContent>
                  {myClasses.map((c) => (
                    <SelectItem key={c.classSubjectId} value={String(c.classSubjectId)}>
                      {c.className} — {c.subjectName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                className="w-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                onClick={() => void loadMarks()}
                disabled={loading || !examinationId || !classSubjectId}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}{" "}
                Load marks sheet
              </Button>
            </div>
          </div>

          {roster && !loading && (
            <>
              <p className="mt-4 text-xs text-slate-500">
                {roster.examSubject.className} · {roster.examSubject.subjectName} — max score{" "}
                <b className="text-slate-700">{roster.examSubject.maxMarks}</b>
              </p>
              <p className="mt-2 text-xs font-semibold capitalize text-slate-600">
                Mark sheet: {roster.examSubject.submissionStatus}
              </p>
              <div className="mt-3 max-h-[420px] overflow-y-auto rounded-2xl border border-slate-100">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 text-left font-semibold">Student</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Adm. no.</th>
                      {roster.examSubject.components.length ? (
                        roster.examSubject.components.map((component) => (
                          <th key={component.id} className="px-4 py-2.5 text-left font-semibold">
                            {component.name} ({component.weightPercent}%)
                          </th>
                        ))
                      ) : (
                        <th className="px-4 py-2.5 text-left font-semibold">Score</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {roster.students.map((student) => (
                      <tr key={student.id} className="border-t border-slate-100">
                        <td className="px-4 py-2.5 font-semibold text-slate-700">
                          {student.fullName}
                        </td>
                        <td className="px-4 py-2.5 text-slate-500">{student.admissionNumber}</td>
                        {roster.examSubject.components.length ? (
                          roster.examSubject.components.map((component) => (
                            <td key={component.id} className="px-4 py-2.5">
                              <Input
                                type="number"
                                min={0}
                                max={component.maxMarks}
                                step="0.5"
                                disabled={["submitted", "approved", "published"].includes(
                                  roster.examSubject.submissionStatus,
                                )}
                                value={componentScores[student.enrollmentId]?.[component.id] ?? ""}
                                onChange={(event) =>
                                  setComponentScores((previous) => ({
                                    ...previous,
                                    [student.enrollmentId]: {
                                      ...previous[student.enrollmentId],
                                      [component.id]: event.target.value,
                                    },
                                  }))
                                }
                                className="h-8 w-24 rounded-lg text-xs"
                              />
                            </td>
                          ))
                        ) : (
                          <td className="px-4 py-2.5">
                            <Input
                              type="number"
                              min={0}
                              max={roster.examSubject.maxMarks}
                              step="0.5"
                              disabled={["submitted", "approved", "published"].includes(
                                roster.examSubject.submissionStatus,
                              )}
                              value={scores[student.id] ?? ""}
                              onChange={(e) =>
                                setScores((prev) => ({ ...prev, [student.id]: e.target.value }))
                              }
                              className="h-8 w-24 rounded-lg text-xs"
                            />
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                className="mt-4 rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
                onClick={() => void save(false)}
                disabled={
                  saving ||
                  ["submitted", "approved", "published"].includes(
                    roster.examSubject.submissionStatus,
                  )
                }
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}{" "}
                Save draft
              </Button>
              <Button
                className="ml-3 mt-4 rounded-full bg-emerald-600 hover:bg-emerald-700"
                onClick={() => void save(true)}
                disabled={
                  saving ||
                  ["submitted", "approved", "published"].includes(
                    roster.examSubject.submissionStatus,
                  )
                }
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}{" "}
                Submit for review
              </Button>
            </>
          )}
        </Card>
      </div>
    </Localized>
  );
}

function HomeworkSection({ token }: { token: string }) {
  const [items, setItems] = useState<HomeworkItem[]>([]);
  const [myClasses, setMyClasses] = useState<TeacherOverview["myClasses"]>([]);
  const [classSubjectId, setClassSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function refresh() {
    setLoading(true);
    try {
      const result = await listHomework(token);
      setItems(result.homework);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not load homework.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    let active = true;
    getTeacherOverview(token)
      .then((data) => {
        if (active) setMyClasses(data.myClasses);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function submit() {
    setSaving(true);
    setFeedback(null);
    try {
      const result = await createHomework(token, {
        classSubjectId: Number(classSubjectId),
        title,
        description: description || null,
        dueDate,
      });
      setFeedback({ tone: "ok", text: result.message });
      setTitle("");
      setDescription("");
      setDueDate("");
      setClassSubjectId("");
      await refresh();
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not add the homework.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    try {
      await deleteHomework(token, id);
      setFeedback({ tone: "ok", text: "Homework deleted." });
      await refresh();
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not delete the homework.",
      });
    }
  }

  return (
    <Localized>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card
          title="Assign new homework"
          subtitle="Give your class an assignment"
          icon={NotebookPen}
        >
          <Banner feedback={feedback} />
          <div className="mt-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Class & subject</Label>
              <Select value={classSubjectId} onValueChange={setClassSubjectId}>
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue placeholder="Choose your class" />
                </SelectTrigger>
                <SelectContent>
                  {myClasses.map((c) => (
                    <SelectItem key={c.classSubjectId} value={String(c.classSubjectId)}>
                      {c.className} — {c.subjectName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 exercises"
                className="rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Instructions</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional details…"
                className="min-h-[80px] rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Due date</Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-xl text-xs"
              />
            </div>
            <Button
              className="w-full rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
              onClick={() => void submit()}
              disabled={saving || !classSubjectId || !title.trim() || !dueDate}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}{" "}
              Add homework
            </Button>
          </div>
        </Card>

        <Card title="Assigned homework" subtitle="Your recent assignments" icon={NotebookPen}>
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : items.length ? (
            <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-start justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                      {item.description || item.className + " · " + item.subjectName}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-rose-500">
                      {item.className} · due{" "}
                      {new Date(item.dueDate).toLocaleDateString("en", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void remove(item.id)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No homework assigned yet.</p>
          )}
        </Card>
      </div>
    </Localized>
  );
}

function NoticesSection({ token }: { token: string }) {
  const [notices, setNotices] = useState<TeacherNotice[]>([]);
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([listTeacherNotices(token), listTeacherEvents(token)])
      .then(([noticeResult, eventResult]) => {
        if (!active) return;
        setNotices(noticeResult.notices);
        setEvents(eventResult.events);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load notices.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Localized>
      <section className="grid gap-5 xl:grid-cols-2">
        <Card title="School notices" subtitle="Official published updates" icon={Megaphone}>
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : notices.length ? (
            <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {notices.map((notice) => (
                <li
                  key={notice.id}
                  className="rounded-xl border-l-2 border-rose-500 bg-slate-50/60 py-2 pl-3 pr-3"
                >
                  <p className="line-clamp-1 text-sm font-semibold text-slate-800">
                    {notice.title}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                    {notice.excerpt || "Published school update"}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {notice.publishedAt
                      ? new Date(notice.publishedAt).toLocaleDateString("en", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Published"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No published notices yet.</p>
          )}
        </Card>

        <Card
          title="School calendar"
          subtitle="Scheduled events you should know about"
          icon={CalendarDays}
        >
          {error && <p className="text-xs text-rose-600">{error}</p>}
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : events.length ? (
            <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="rounded-xl bg-gradient-to-r from-rose-50 to-fuchsia-50 px-4 py-3"
                >
                  <p className="text-sm font-semibold text-rose-700">{event.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {event.venue || "School campus"} ·{" "}
                    {new Date(event.startsAt).toLocaleString("en", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No scheduled events.</p>
          )}
        </Card>
      </section>
    </Localized>
  );
}

function MessagingSection({ token }: { token: string }) {
  const [messages, setMessages] = useState<TeacherMessage[]>([]);
  const [colleagues, setColleagues] = useState<{ id: number; fullName: string; role: string }[]>(
    [],
  );
  const [recipientId, setRecipientId] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function refresh() {
    setLoading(true);
    try {
      const result = await listTeacherMessages(token);
      setMessages(result.messages);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not load messages.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // Staff directory for the recipient dropdown; falls back quietly.
    fetch("/api/teacher/colleagues", { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : { colleagues: [] }))
      .then((data: { colleagues?: { id: number; fullName: string; role: string }[] }) => {
        setColleagues(data.colleagues ?? []);
      })
      .catch(() => setColleagues([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function submit() {
    setSending(true);
    setFeedback(null);
    try {
      const result = await sendTeacherMessage(token, {
        recipientId: Number(recipientId),
        subject: subject || "(no subject)",
        body,
      });
      setFeedback({ tone: "ok", text: result.message });
      setSubject("");
      setBody("");
      setRecipientId("");
      await refresh();
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not send the message.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <Localized>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card title="Write a message" subtitle="Send an internal message" icon={MessageSquare}>
          <Banner feedback={feedback} />
          <div className="mt-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Recipient</Label>
              <Select value={recipientId} onValueChange={setRecipientId}>
                <SelectTrigger className="w-full rounded-xl text-xs">
                  <SelectValue placeholder="Choose a colleague" />
                </SelectTrigger>
                <SelectContent>
                  {colleagues.map((colleague) => (
                    <SelectItem key={colleague.id} value={String(colleague.id)}>
                      {colleague.fullName} ({colleague.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!colleagues.length && (
                <p className="text-[10px] text-slate-400">
                  The staff list is not available right now — try again later.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Subject</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Optional"
                className="rounded-xl text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-600">Message</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message…"
                className="min-h-[100px] rounded-xl text-xs"
              />
            </div>
            <Button
              className="w-full rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:from-fuchsia-700 hover:to-rose-600"
              onClick={() => void submit()}
              disabled={sending || !recipientId || !body.trim()}
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}{" "}
              Send message
            </Button>
          </div>
        </Card>

        <Card title="Your messages" subtitle="Recent conversations" icon={MessageSquare}>
          {loading ? (
            <p className="text-xs text-slate-400">Loading…</p>
          ) : messages.length ? (
            <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {messages.map((message) => (
                <li key={message.id} className="rounded-xl bg-slate-50 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {message.subject}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${message.senderId === message.recipientId ? "" : ""}`}
                    />
                  </div>
                  <p className="mt-1 line-clamp-3 text-[11px] text-slate-500">{message.body}</p>
                  <p className="mt-1 text-[10px] font-medium text-slate-400">
                    {message.senderName} → {message.recipientName} ·{" "}
                    {new Date(message.createdAt).toLocaleDateString("en", {
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-400">No messages yet.</p>
          )}
        </Card>
      </div>
    </Localized>
  );
}

export function TeacherWorkspace({ token, section }: { token: string | null; section: string }) {
  const [overview, setOverview] = useState<TeacherOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError("");
    getTeacherOverview(token)
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load your dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (!token) {
    return (
      <Localized>
        <div className="rounded-3xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          Your session has expired. Please sign in again.
        </div>
      </Localized>
    );
  }

  switch (section) {
    case "Dashboard":
      return (
        <Localized>
          <TeacherHome overview={overview} loading={loading} error={error} />
        </Localized>
      );
    case "Attendance":
      return (
        <Localized>
          <AttendanceSection token={token} />
        </Localized>
      );
    case "Exam":
      return (
        <Localized>
          <ExamsSection token={token} />
        </Localized>
      );
    case "Homework":
      return (
        <Localized>
          <HomeworkSection token={token} />
        </Localized>
      );
    case "Notice":
      return (
        <Localized>
          <NoticesSection token={token} />
        </Localized>
      );
    case "Messaging":
      return (
        <Localized>
          <MessagingSection token={token} />
        </Localized>
      );
    default:
      return null;
  }
}
