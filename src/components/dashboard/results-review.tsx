import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Loader2, RefreshCw, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StudentAccountLinking } from "@/components/dashboard/student-account-linking";
import { Localized } from "@/lib/i18n";
import {
  listMarkSubmissions,
  getResultsConfiguration,
  linkGuardianAccount,
  publishClassTermResults,
  registerStudent,
  reopenPublishedCorrection,
  reviewMarkSubmission,
  saveClassCodeSegment,
  saveExamComponents,
  saveGradingBands,
  type ResultsConfiguration,
  type MarkSubmission,
} from "@/lib/backend-api";

type Notice = { error: boolean; text: string } | null;

export function ResultsReview({
  token,
  canReview,
  canConfigure,
  canRegister,
}: {
  token: string;
  canReview: boolean;
  canConfigure: boolean;
  canRegister: boolean;
}) {
  const [submissions, setSubmissions] = useState<MarkSubmission[]>([]);
  const [configuration, setConfiguration] = useState<ResultsConfiguration | null>(null);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [classSegment, setClassSegment] = useState("");
  const [selectedYearId, setSelectedYearId] = useState("");
  const [bands, setBands] = useState<
    { grade: string; description: string; minimumPercent: number; maximumPercent: number }[]
  >([]);
  const [selectedPaperId, setSelectedPaperId] = useState("");
  const [selectedGuardianId, setSelectedGuardianId] = useState("");
  const [selectedParentUserId, setSelectedParentUserId] = useState("");
  const [components, setComponents] = useState<
    { name: string; maxMarks: number; weightPercent: number }[]
  >([]);
  const [newStudent, setNewStudent] = useState({
    firstName: "",
    lastName: "",
    gender: "" as "" | "male" | "female" | "other",
    admissionDate: "",
    dateOfBirth: "",
    academicYearId: "",
    classId: "",
  });
  const [issuedCredentials, setIssuedCredentials] = useState<{
    admissionNumber: string;
    smdsCode: string;
    pin: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [reviewData, configData] = await Promise.all([
        canReview ? listMarkSubmissions(token) : Promise.resolve({ submissions: [] }),
        getResultsConfiguration(token),
      ]);
      setSubmissions(reviewData.submissions);
      setConfiguration(configData);
      const currentYearId = String(
        configData.academicYears.find((year) => Number(year.isCurrent) === 1)?.id ?? "",
      );
      setSelectedYearId((selected) => selected || currentYearId);
      setNewStudent((current) => ({
        ...current,
        academicYearId: current.academicYearId || currentYearId,
      }));
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not load mark submissions.",
      });
    } finally {
      setLoading(false);
    }
  }, [canReview, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function review(item: MarkSubmission, status: "approved" | "rejected") {
    const note =
      status === "rejected"
        ? (window.prompt("Reason for returning these marks:")?.trim() ?? "")
        : "";
    if (status === "rejected" && !note) return;
    setBusy(true);
    setNotice(null);
    try {
      await reviewMarkSubmission(token, item.id, status, note);
      setNotice({
        error: false,
        text:
          status === "approved" ? "Mark sheet approved." : "Mark sheet returned to the teacher.",
      });
      await refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not update review.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function publish(item: MarkSubmission) {
    setBusy(true);
    setNotice(null);
    try {
      const result = await publishClassTermResults(token, item.classId, item.termId);
      setNotice({ error: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not publish results.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function correct(item: MarkSubmission) {
    const reason = window.prompt("Reason for reopening published results:")?.trim() ?? "";
    if (!reason) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await reopenPublishedCorrection(token, item.id, reason);
      setNotice({ error: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not reopen the results.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveConfiguration(kind: "class" | "bands" | "components" | "parent") {
    setBusy(true);
    setNotice(null);
    try {
      const result =
        kind === "class"
          ? await saveClassCodeSegment(token, Number(selectedClassId), classSegment)
          : kind === "bands"
            ? await saveGradingBands(token, Number(selectedYearId), bands)
            : kind === "components"
              ? await saveExamComponents(token, Number(selectedPaperId), components)
              : await linkGuardianAccount(
                  token,
                  Number(selectedGuardianId),
                  selectedParentUserId ? Number(selectedParentUserId) : null,
                );
      setNotice({ error: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not save results configuration.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function createStudent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setIssuedCredentials(null);
    try {
      const result = await registerStudent(token, {
        ...newStudent,
        gender: newStudent.gender as "male" | "female" | "other",
        academicYearId: Number(newStudent.academicYearId),
        classId: Number(newStudent.classId),
        ...(newStudent.dateOfBirth && { dateOfBirth: newStudent.dateOfBirth }),
      });
      setIssuedCredentials({
        admissionNumber: result.admissionNumber,
        smdsCode: result.smdsCode,
        pin: result.pin,
      });
      setNotice({ error: false, text: result.message });
      setNewStudent({
        firstName: "",
        lastName: "",
        gender: "",
        admissionDate: "",
        dateOfBirth: "",
        academicYearId: String(
          configuration?.academicYears.find((year) => Number(year.isCurrent) === 1)?.id ?? "",
        ),
        classId: "",
      });
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Could not register the student.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized>
      <section className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-emerald-900 p-6 text-white">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              School results
            </p>
            <h2 className="mt-1 text-2xl font-bold">
              {canReview ? "Results review" : "Student registration"}
            </h2>
            <p className="mt-1 text-sm text-emerald-100">
              {canReview
                ? "Review teacher submissions and publish complete class results."
                : "Register a student and issue their permanent result code and PIN."}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => void refresh()}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </header>
        {notice && (
          <p
            role="status"
            className={`rounded-xl px-4 py-3 text-sm ${notice.error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}
          >
            {notice.text}
          </p>
        )}
        {canReview && (
          <div className="overflow-x-auto rounded-3xl border bg-white shadow-sm">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  {["Teacher", "Class / subject", "Exam / term", "Marks", "Status", "Review"].map(
                    (label) => (
                      <th key={label} className="px-4 py-3 font-semibold">
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {submissions.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3">{item.teacher}</td>
                    <td className="px-4 py-3">
                      {item.className} · {item.subjectName}
                    </td>
                    <td className="px-4 py-3">
                      {item.examination}
                      <span className="block text-xs text-slate-500">
                        {item.academicYear} · {item.termName}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {item.markedStudents} / {item.enrolledStudents}
                    </td>
                    <td className="px-4 py-3 capitalize">{item.status}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {item.status === "submitted" || item.status === "rejected" ? (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => void review(item, "approved")}
                              className="gap-1 bg-emerald-700"
                            >
                              <Check className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void review(item, "rejected")}
                              className="gap-1"
                            >
                              <X className="h-3.5 w-3.5" /> Return
                            </Button>
                          </>
                        ) : item.status === "approved" ? (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => void publish(item)}
                            className="gap-1"
                          >
                            <Send className="h-3.5 w-3.5" /> Publish class results
                          </Button>
                        ) : item.status === "published" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void correct(item)}
                          >
                            Reopen correction
                          </Button>
                        ) : (
                          item.reviewNote
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && !submissions.length && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      No mark sheets have been submitted.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        {canRegister && configuration && (
          <section className="rounded-3xl border bg-white p-5 shadow-sm">
            <h3 className="font-bold">Register student and issue results PIN</h3>
            <p className="mt-1 text-sm text-slate-500">
              Admission numbers are assigned automatically. The generated PIN appears once; give it
              directly to the student or guardian.
            </p>
            <form
              onSubmit={createStudent}
              className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            >
              <input
                aria-label="First name"
                required
                maxLength={80}
                value={newStudent.firstName}
                onChange={(event) =>
                  setNewStudent((v) => ({ ...v, firstName: event.target.value }))
                }
                placeholder="First name"
                className="h-10 rounded-md border px-3 text-sm"
              />
              <input
                aria-label="Last name"
                required
                maxLength={80}
                value={newStudent.lastName}
                onChange={(event) => setNewStudent((v) => ({ ...v, lastName: event.target.value }))}
                placeholder="Last name"
                className="h-10 rounded-md border px-3 text-sm"
              />
              <input
                aria-label="Admission number (generated automatically)"
                disabled
                placeholder="Generated automatically"
                className="h-10 rounded-md border bg-slate-50 px-3 text-sm text-slate-500"
              />
              <select
                aria-label="Gender"
                required
                value={newStudent.gender}
                onChange={(event) =>
                  setNewStudent((v) => ({ ...v, gender: event.target.value as typeof v.gender }))
                }
                className="h-10 rounded-md border px-3 text-sm"
              >
                <option value="">Gender</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
              <input
                aria-label="Admission date"
                required
                type="date"
                value={newStudent.admissionDate}
                onChange={(event) =>
                  setNewStudent((v) => ({ ...v, admissionDate: event.target.value }))
                }
                className="h-10 rounded-md border px-3 text-sm"
              />
              <input
                aria-label="Date of birth"
                type="date"
                value={newStudent.dateOfBirth}
                onChange={(event) =>
                  setNewStudent((v) => ({ ...v, dateOfBirth: event.target.value }))
                }
                className="h-10 rounded-md border px-3 text-sm"
              />
              <Select
                value={newStudent.academicYearId}
                onValueChange={(value) => setNewStudent((v) => ({ ...v, academicYearId: value }))}
                required
              >
                <SelectTrigger
                  aria-label="Academic year"
                  className="h-10 rounded-md border px-3 text-sm"
                >
                  <SelectValue placeholder="Academic year" />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  side="bottom"
                  align="start"
                  className="z-[100] max-h-60"
                >
                  <SelectItem value="__placeholder" disabled>
                    Academic year
                  </SelectItem>
                  {configuration.academicYears.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={newStudent.classId}
                onValueChange={(value) => setNewStudent((v) => ({ ...v, classId: value }))}
                required
              >
                <SelectTrigger
                  aria-label="Admission class"
                  className="h-10 rounded-md border px-3 text-sm"
                >
                  <SelectValue placeholder="Admission class" />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  side="bottom"
                  align="start"
                  className="z-[100] max-h-60"
                >
                  <SelectItem value="__placeholder" disabled>
                    Admission class
                  </SelectItem>
                  {configuration.classes.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>
                      {item.name}
                      {item.smdsCodeSegment ? ` · ${item.smdsCodeSegment}` : " · segment not set"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="submit"
                disabled={
                  busy ||
                  !configuration.classes.some(
                    (item) =>
                      item.id === Number(newStudent.classId) && Boolean(item.smdsCodeSegment),
                  )
                }
                className="sm:col-span-2 lg:col-span-1"
              >
                Register and issue credentials
              </Button>
            </form>
            {issuedCredentials && (
              <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
                <p className="font-semibold text-amber-900">
                  Save these student details. The results PIN appears only once.
                </p>
                <p className="mt-1">
                  Admission number: <strong>{issuedCredentials.admissionNumber}</strong>
                </p>
                <p>
                  SMDS code: <strong>{issuedCredentials.smdsCode}</strong>
                </p>
                <p>
                  Results PIN: <strong>{issuedCredentials.pin}</strong>
                </p>
              </div>
            )}
          </section>
        )}
        {canConfigure && configuration && (
          <div className="grid gap-4 xl:grid-cols-3">
            <section className="space-y-3 rounded-3xl border bg-white p-5">
              <h3 className="font-bold">SMDS class segments</h3>
              <select
                aria-label="Class"
                value={selectedClassId}
                onChange={(event) => {
                  setSelectedClassId(event.target.value);
                  setClassSegment(
                    configuration.classes.find((item) => String(item.id) === event.target.value)
                      ?.smdsCodeSegment ?? "",
                  );
                }}
                className="h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="">Select class</option>
                {configuration.classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <input
                aria-label="SMDS class segment"
                value={classSegment}
                maxLength={10}
                onChange={(event) => setClassSegment(event.target.value.toUpperCase())}
                placeholder="For example P2"
                className="h-10 w-full rounded-md border px-3 text-sm"
              />
              <Button
                disabled={busy || !selectedClassId}
                onClick={() => void saveConfiguration("class")}
              >
                Save segment
              </Button>
            </section>
            <section className="space-y-3 rounded-3xl border bg-white p-5">
              <h3 className="font-bold">Grade bands</h3>
              <select
                aria-label="Academic year"
                value={selectedYearId}
                onChange={(event) => setSelectedYearId(event.target.value)}
                className="h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="">Select year</option>
                {configuration.academicYears.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {bands.map((band, index) => (
                <div key={index} className="grid grid-cols-2 gap-2">
                  <input
                    aria-label="Grade label"
                    placeholder="Grade"
                    value={band.grade}
                    onChange={(event) =>
                      setBands((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, grade: event.target.value } : row,
                        ),
                      )
                    }
                    className="h-9 rounded-md border px-2 text-sm"
                  />
                  <input
                    aria-label="Grade description"
                    placeholder="Description"
                    value={band.description}
                    onChange={(event) =>
                      setBands((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, description: event.target.value } : row,
                        ),
                      )
                    }
                    className="h-9 rounded-md border px-2 text-sm"
                  />
                  <input
                    aria-label="Minimum percent"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="Minimum %"
                    value={band.minimumPercent}
                    onChange={(event) =>
                      setBands((rows) =>
                        rows.map((row, i) =>
                          i === index
                            ? { ...row, minimumPercent: Number(event.target.value) }
                            : row,
                        ),
                      )
                    }
                    className="h-9 rounded-md border px-2 text-sm"
                  />
                  <input
                    aria-label="Maximum percent"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    placeholder="Maximum %"
                    value={band.maximumPercent}
                    onChange={(event) =>
                      setBands((rows) =>
                        rows.map((row, i) =>
                          i === index
                            ? { ...row, maximumPercent: Number(event.target.value) }
                            : row,
                        ),
                      )
                    }
                    className="h-9 rounded-md border px-2 text-sm"
                  />
                </div>
              ))}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() =>
                    setBands((rows) => [
                      ...rows,
                      { grade: "", description: "", minimumPercent: 0, maximumPercent: 100 },
                    ])
                  }
                >
                  Add band
                </Button>
                <Button
                  disabled={busy || !selectedYearId || !bands.length}
                  onClick={() => void saveConfiguration("bands")}
                >
                  Save grade bands
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                Enter the school’s actual ranges; no grading values are preconfigured.
              </p>
            </section>
            <section className="space-y-3 rounded-3xl border bg-white p-5">
              <h3 className="font-bold">Assessment components</h3>
              <select
                aria-label="Exam subject"
                value={selectedPaperId}
                onChange={(event) => setSelectedPaperId(event.target.value)}
                className="h-10 w-full rounded-md border px-3 text-sm"
              >
                <option value="">Select exam subject</option>
                {configuration.examSubjects.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.academicYear} · {item.termName} · {item.className} · {item.subjectName} ·{" "}
                    {item.examination}
                  </option>
                ))}
              </select>
              {components.map((component, index) => (
                <div key={index} className="grid grid-cols-3 gap-2">
                  <input
                    aria-label="Component"
                    placeholder="Component"
                    value={component.name}
                    onChange={(event) =>
                      setComponents((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, name: event.target.value } : row,
                        ),
                      )
                    }
                    className="h-9 min-w-0 rounded-md border px-2 text-sm"
                  />
                  <input
                    aria-label="Component maximum marks"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={component.maxMarks}
                    onChange={(event) =>
                      setComponents((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, maxMarks: Number(event.target.value) } : row,
                        ),
                      )
                    }
                    className="h-9 min-w-0 rounded-md border px-2 text-sm"
                  />
                  <input
                    aria-label="Component weight percent"
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    value={component.weightPercent}
                    onChange={(event) =>
                      setComponents((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, weightPercent: Number(event.target.value) } : row,
                        ),
                      )
                    }
                    className="h-9 min-w-0 rounded-md border px-2 text-sm"
                  />
                </div>
              ))}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  disabled={components.length >= 12}
                  onClick={() =>
                    setComponents((rows) => [
                      ...rows,
                      { name: "", maxMarks: 100, weightPercent: 0 },
                    ])
                  }
                >
                  Add component
                </Button>
                <Button
                  disabled={busy || !selectedPaperId || !components.length}
                  onClick={() => void saveConfiguration("components")}
                >
                  Save components
                </Button>
              </div>
              <p className="text-xs text-slate-500">
                Component weights must total 100% and cannot be changed after marks are entered.
              </p>
            </section>
          </div>
        )}
        {canConfigure && configuration && (
          <section className="rounded-3xl border bg-white p-5 shadow-sm">
            <h3 className="font-bold">Link parent accounts</h3>
            <p className="mt-1 text-sm text-slate-500">
              Only linked guardian records can access a child’s results from the parent dashboard.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <select
                aria-label="Guardian record"
                value={selectedGuardianId}
                onChange={(event) => {
                  setSelectedGuardianId(event.target.value);
                  setSelectedParentUserId(
                    String(
                      configuration.guardians.find((item) => String(item.id) === event.target.value)
                        ?.userId ?? "",
                    ),
                  );
                }}
                className="h-10 rounded-md border px-3 text-sm"
              >
                <option value="">Select guardian</option>
                {configuration.guardians.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.fullName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Parent account"
                value={selectedParentUserId}
                onChange={(event) => setSelectedParentUserId(event.target.value)}
                className="h-10 rounded-md border px-3 text-sm"
              >
                <option value="">Unlink account</option>
                {configuration.parentUsers.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.fullName} · {item.email}
                  </option>
                ))}
              </select>
              <Button
                disabled={busy || !selectedGuardianId}
                onClick={() => void saveConfiguration("parent")}
              >
                Save parent link
              </Button>
            </div>
          </section>
        )}
        {canConfigure && <StudentAccountLinking token={token} />}
      </section>
    </Localized>
  );
}
