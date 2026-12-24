import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Check, Loader2, RefreshCw, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  decideMarkAppeal,
  getAppealWindowConfiguration,
  listMarkAppeals,
  respondToMarkAppeal,
  saveAppealWindow,
  type AppealWindowConfiguration,
  type MarkAppeal,
} from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

type Notice = { isError: boolean; text: string } | null;

export function MarkAppealsWorkspace({
  token,
  canManageWindows,
  canDecide,
  canRespond,
}: {
  token: string;
  canManageWindows: boolean;
  canDecide: boolean;
  canRespond: boolean;
}) {
  const [appeals, setAppeals] = useState<MarkAppeal[]>([]);
  const [configuration, setConfiguration] = useState<AppealWindowConfiguration | null>(null);
  const [windows, setWindows] = useState<Record<number, { opensAt: string; closesAt: string }>>({});
  const [responses, setResponses] = useState<Record<number, string>>({});
  const [decisions, setDecisions] = useState<
    Record<number, { decision: "approved" | "rejected"; note: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [appealData, windowData] = await Promise.all([
        listMarkAppeals(token),
        canManageWindows ? getAppealWindowConfiguration(token) : Promise.resolve(null),
      ]);
      setAppeals(appealData.appeals);
      if (windowData) {
        setConfiguration(windowData);
        setWindows(
          Object.fromEntries(
            windowData.examinations.map((item) => [
              item.examinationId,
              {
                opensAt: toLocalInput(item.opensAt),
                closesAt: toLocalInput(item.closesAt),
              },
            ]),
          ),
        );
      }
    } catch (error) {
      setNotice({
        isError: true,
        text: error instanceof Error ? error.message : "Could not load appeals.",
      });
    } finally {
      setLoading(false);
    }
  }, [canManageWindows, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function saveWindow(examinationId: number) {
    const value = windows[examinationId];
    if (!value?.opensAt || !value.closesAt) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await saveAppealWindow(token, examinationId, value.opensAt, value.closesAt);
      setNotice({ isError: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        isError: true,
        text: error instanceof Error ? error.message : "Could not save the appeal period.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function sendTeacherResponse(appeal: MarkAppeal) {
    const response = responses[appeal.id]?.trim() ?? "";
    if (!response) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await respondToMarkAppeal(token, appeal.id, response);
      setNotice({ isError: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        isError: true,
        text: error instanceof Error ? error.message : "Could not submit the teacher response.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function submitDecision(appeal: MarkAppeal) {
    const value = decisions[appeal.id];
    if (!value?.note.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const result = await decideMarkAppeal(token, appeal.id, value.decision, value.note.trim());
      setNotice({ isError: false, text: result.message });
      await refresh();
    } catch (error) {
      setNotice({
        isError: true,
        text: error instanceof Error ? error.message : "Could not save the appeal decision.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized>
      <section className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-emerald-950 p-6 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
              Student support
            </p>
            <h2 className="mt-1 text-2xl font-bold">Marks appeals</h2>
            <p className="mt-1 text-sm text-emerald-100">
              Teachers respond first; the head teacher or school administration records the final
              decision.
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
            className={`rounded-xl px-4 py-3 text-sm ${notice.isError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800"}`}
          >
            {notice.text}
          </p>
        )}

        {canManageWindows && configuration && (
          <section className="rounded-3xl border bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                <CalendarClock className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-bold">Appeal calendar</h3>
                <p className="text-sm text-slate-600">
                  Set one appeal window for each examination.
                </p>
              </div>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {configuration.examinations.map((exam) => (
                <div key={exam.examinationId} className="rounded-2xl border p-4">
                  <div>
                    <p className="font-semibold text-slate-900">{exam.examination}</p>
                    <p className="text-xs text-slate-500">
                      {exam.academicYear} · {exam.termName}
                    </p>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs font-semibold text-slate-600">
                      Opens at
                      <input
                        aria-label={`Appeal opens for ${exam.examination}`}
                        type="datetime-local"
                        value={windows[exam.examinationId]?.opensAt ?? ""}
                        onChange={(event) =>
                          setWindows((current) => ({
                            ...current,
                            [exam.examinationId]: {
                              ...current[exam.examinationId],
                              opensAt: event.target.value,
                              closesAt: current[exam.examinationId]?.closesAt ?? "",
                            },
                          }))
                        }
                        className="h-10 w-full rounded-md border px-2 text-sm font-normal text-slate-900"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-slate-600">
                      Closes at
                      <input
                        aria-label={`Appeal closes for ${exam.examination}`}
                        type="datetime-local"
                        value={windows[exam.examinationId]?.closesAt ?? ""}
                        onChange={(event) =>
                          setWindows((current) => ({
                            ...current,
                            [exam.examinationId]: {
                              ...current[exam.examinationId],
                              opensAt: current[exam.examinationId]?.opensAt ?? "",
                              closesAt: event.target.value,
                            },
                          }))
                        }
                        className="h-10 w-full rounded-md border px-2 text-sm font-normal text-slate-900"
                      />
                    </label>
                  </div>
                  <Button
                    size="sm"
                    className="mt-3"
                    disabled={
                      busy ||
                      !windows[exam.examinationId]?.opensAt ||
                      !windows[exam.examinationId]?.closesAt
                    }
                    onClick={() => void saveWindow(exam.examinationId)}
                  >
                    {exam.windowId ? "Update period" : "Publish period"}
                  </Button>
                </div>
              ))}
              {!configuration.examinations.length && (
                <p className="text-sm text-slate-500">
                  No examinations are available to configure.
                </p>
              )}
            </div>
          </section>
        )}

        <section className="space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Appeal queue</h3>
              <p className="text-sm text-slate-600">
                {canRespond
                  ? "Your assigned subject appeals"
                  : "Review submitted student complaints"}
              </p>
            </div>
            <span className="text-xs text-slate-500">
              {appeals.length} record{appeals.length === 1 ? "" : "s"}
            </span>
          </div>
          {loading && (
            <p className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
              Loading appeal queue…
            </p>
          )}
          {!loading && !appeals.length && (
            <p className="rounded-2xl border bg-white p-8 text-center text-sm text-slate-500">
              No appeals are waiting in this queue.
            </p>
          )}
          {appeals.map((appeal) => (
            <article
              key={appeal.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {appeal.studentName}{" "}
                    <span className="font-normal text-slate-500">
                      · {appeal.studentCode ?? "No SMDS code"}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-emerald-900">
                    {appeal.examination} · {appeal.subject} · {appeal.className}
                  </p>
                  <p className="text-xs text-slate-500">
                    {appeal.academicYear} · {appeal.termName} · Mark {appeal.score}/
                    {appeal.maxMarks}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${appeal.status === "teacher_review" ? "bg-amber-100 text-amber-900" : appeal.status === "admin_review" ? "bg-sky-100 text-sky-900" : appeal.status === "approved" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-800"}`}
                >
                  {appeal.status.replaceAll("_", " ")}
                </span>
              </div>
              <div className="mt-4 rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Student complaint
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{appeal.reason}</p>
              </div>
              {appeal.teacherResponse && (
                <div className="mt-3 rounded-xl border border-sky-100 bg-sky-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-900">
                    Teacher response
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                    {appeal.teacherResponse}
                  </p>
                </div>
              )}
              {appeal.decisionNote && (
                <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Final decision note
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">
                    {appeal.decisionNote}
                  </p>
                </div>
              )}
              {canRespond && appeal.status === "teacher_review" && (
                <div className="mt-4 space-y-3">
                  <label className="block space-y-2 text-sm font-semibold">
                    Teacher response
                    <textarea
                      minLength={5}
                      maxLength={2000}
                      value={responses[appeal.id] ?? ""}
                      onChange={(event) =>
                        setResponses((current) => ({ ...current, [appeal.id]: event.target.value }))
                      }
                      className="min-h-24 w-full rounded-md border p-3 text-sm font-normal"
                      placeholder="Explain what you found when reviewing the mark."
                    />
                  </label>
                  <Button
                    disabled={busy || (responses[appeal.id] ?? "").trim().length < 5}
                    onClick={() => void sendTeacherResponse(appeal)}
                    className="gap-2"
                  >
                    <Send className="h-4 w-4" /> Send to administration
                  </Button>
                </div>
              )}
              {canDecide && appeal.status === "admin_review" && (
                <div className="mt-4 space-y-3">
                  <label className="block space-y-2 text-sm font-semibold">
                    Decision note
                    <textarea
                      minLength={5}
                      maxLength={2000}
                      value={decisions[appeal.id]?.note ?? ""}
                      onChange={(event) =>
                        setDecisions((current) => ({
                          ...current,
                          [appeal.id]: {
                            decision: current[appeal.id]?.decision ?? "approved",
                            note: event.target.value,
                          },
                        }))
                      }
                      className="min-h-24 w-full rounded-md border p-3 text-sm font-normal"
                      placeholder="Explain the final decision for the student."
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={busy || (decisions[appeal.id]?.note.trim().length ?? 0) < 5}
                      onClick={() => {
                        setDecisions((current) => ({
                          ...current,
                          [appeal.id]: { ...current[appeal.id], decision: "approved" },
                        }));
                        void submitDecision({ ...appeal });
                      }}
                      className="gap-2 bg-emerald-700"
                    >
                      <Check className="h-4 w-4" /> Approve appeal
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy || (decisions[appeal.id]?.note.trim().length ?? 0) < 5}
                      onClick={() => {
                        const note = decisions[appeal.id]?.note ?? "";
                        setDecisions((current) => ({
                          ...current,
                          [appeal.id]: { decision: "rejected", note },
                        }));
                        void decideMarkAppeal(token, appeal.id, "rejected", note)
                          .then(async (result) => {
                            setNotice({ isError: false, text: result.message });
                            await refresh();
                          })
                          .catch((error) =>
                            setNotice({
                              isError: true,
                              text:
                                error instanceof Error
                                  ? error.message
                                  : "Could not save the decision.",
                            }),
                          );
                      }}
                      className="gap-2"
                    >
                      <X className="h-4 w-4" /> Reject appeal
                    </Button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      </section>
    </Localized>
  );
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return value.slice(0, 16).replace(" ", "T");
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
