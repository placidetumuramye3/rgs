import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Loader2,
  LockKeyhole,
  MessageSquareText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/hooks/use-session";
import { LanguageSelector, Localized, useLanguage } from "@/lib/i18n";
import {
  getBackendToken,
  getOwnAppealOptions,
  getPublicAppealOptions,
  getPublicAppealWindows,
  submitOwnMarkAppeal,
  submitPublicMarkAppeal,
  type AppealMarkOption,
  type PublicAppealWindow,
} from "@/lib/backend-api";

export const Route = createFileRoute("/results/appeal")({
  head: () => ({
    meta: [{ title: "Appeal a Mark — Ruhuha Green Star" }, { name: "robots", content: "noindex" }],
  }),
  component: AppealPage,
});

function AppealPage() {
  const { language } = useLanguage();
  const { user, loading: sessionLoading } = useSession();
  const isStudent = user?.roles.includes("student") ?? false;
  const [windows, setWindows] = useState<PublicAppealWindow[]>([]);
  const [marks, setMarks] = useState<AppealMarkOption[]>([]);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [markId, setMarkId] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    getPublicAppealWindows()
      .then(({ windows: available }) => {
        if (active) setWindows(available);
      })
      .catch((failure) => {
        if (active)
          setError(
            failure instanceof Error ? failure.message : "Could not load the appeal calendar.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (sessionLoading || !isStudent) return;
    const token = getBackendToken();
    if (!token) return;
    let active = true;
    getOwnAppealOptions(token)
      .then(({ marks: available }) => {
        if (active) setMarks(available);
      })
      .catch((failure) => {
        if (active)
          setError(failure instanceof Error ? failure.message : "Could not load eligible marks.");
      });
    return () => {
      active = false;
    };
  }, [isStudent, sessionLoading]);

  async function verifyPublicStudent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    setMarks([]);
    setMarkId("");
    try {
      const response = await getPublicAppealOptions(code.trim().toUpperCase(), pin);
      setMarks(response.marks);
      if (!response.marks.length)
        setError("There are no published marks with an open appeal period for this student.");
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Could not verify the student details.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitAppeal(event: FormEvent) {
    event.preventDefault();
    if (!markId || reason.trim().length < 10) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const token = getBackendToken();
      const response =
        isStudent && token
          ? await submitOwnMarkAppeal(token, Number(markId), reason.trim())
          : await submitPublicMarkAppeal(
              code.trim().toUpperCase(),
              pin,
              Number(markId),
              reason.trim(),
            );
      setSuccess(response.message);
      setMarks([]);
      setMarkId("");
      setReason("");
      setCode("");
      setPin("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not submit the appeal.");
    } finally {
      setBusy(false);
    }
  }

  const activeWindows = windows.filter((window) => window.status === "open");

  return (
    <Localized>
      <main className="relative min-h-screen bg-slate-50 px-4 py-7 sm:px-8 sm:py-10">
        <div className="absolute right-4 top-4 z-10 rounded-lg bg-white/90 p-1 shadow">
          <LanguageSelector />
        </div>
        <div className="mx-auto max-w-5xl">
          <Link
            to="/results"
            className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900 hover:text-emerald-700"
          >
            <ArrowLeft className="h-4 w-4" /> Results portal
          </Link>
          <header className="mt-6 rounded-3xl bg-emerald-950 px-6 py-8 text-white sm:px-9">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
              Student support
            </p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Appeal a mark</h1>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100">
              Ask the subject teacher and school administration to review a published mark. Appeals
              are accepted only during the dates shown below.
            </p>
          </header>

          <section className="mt-6">
            <div className="mb-4 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-800" />
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-emerald-900">
                  Appeal calendar
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Dates are set separately for each examination.
                </p>
              </div>
            </div>
            {loading ? (
              <div className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
                Loading appeal dates…
              </div>
            ) : windows.length === 0 ? (
              <div className="rounded-2xl border bg-white p-5 text-sm text-slate-600">
                The school has not published any appeal dates yet.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {windows.map((window) => (
                  <article
                    key={window.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-emerald-950">{window.examination}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {window.academicYear} · {window.termName}
                        </p>
                      </div>
                      <WindowBadge status={window.status} />
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-slate-500">
                          Opens
                        </p>
                        <p className="mt-1 font-medium text-slate-800">
                          {formatDate(window.opensAt, language)}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold uppercase tracking-wider text-slate-500">
                          Closes
                        </p>
                        <p className="mt-1 font-medium text-slate-800">
                          {formatDate(window.closesAt, language)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
                <MessageSquareText className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-bold text-slate-900">Submit your mark complaint</h2>
                <p className="text-sm text-slate-600">
                  The subject teacher responds first. The head teacher or school administration
                  makes the final decision.
                </p>
              </div>
            </div>
            {success && (
              <p
                role="status"
                className="mt-5 flex gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
              >
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                {success}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {error}
              </p>
            )}

            {!sessionLoading && isStudent ? (
              <div className="mt-5">
                <p className="text-sm text-slate-600">
                  Signed in as {user?.fullName}. Only your own published marks in an open appeal
                  period are listed.
                </p>
                {marks.length > 0 ? (
                  <AppealForm
                    marks={marks}
                    markId={markId}
                    setMarkId={setMarkId}
                    reason={reason}
                    setReason={setReason}
                    busy={busy}
                    onSubmit={submitAppeal}
                  />
                ) : (
                  !success && (
                    <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                      {activeWindows.length
                        ? "Sign in to load your eligible marks, or use the SMDS code and PIN form below."
                        : "There is no open appeal period right now."}
                    </p>
                  )
                )}
              </div>
            ) : null}

            {!isStudent && (
              <form
                onSubmit={verifyPublicStudent}
                className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
              >
                <div className="space-y-2">
                  <Label htmlFor="appeal-code">SMDS student code</Label>
                  <Input
                    id="appeal-code"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="SMDS-2026-P2-0001"
                    autoComplete="username"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="appeal-pin">6-digit PIN</Label>
                  <Input
                    id="appeal-pin"
                    value={pin}
                    onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    type="password"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={busy || pin.length !== 6 || activeWindows.length === 0}
                  className="gap-2"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LockKeyhole className="h-4 w-4" />
                  )}{" "}
                  Verify student
                </Button>
              </form>
            )}

            {!sessionLoading && !isStudent && (
              <p className="mt-4 text-xs text-slate-500">
                Have a student account?{" "}
                <Link
                  to="/auth"
                  search={{ redirect: "/dashboard" }}
                  className="font-semibold text-emerald-800 underline"
                >
                  Sign in to the student portal
                </Link>
              </p>
            )}
            {!isStudent && marks.length > 0 && (
              <AppealForm
                marks={marks}
                markId={markId}
                setMarkId={setMarkId}
                reason={reason}
                setReason={setReason}
                busy={busy}
                onSubmit={submitAppeal}
              />
            )}
          </section>
        </div>
      </main>
    </Localized>
  );
}

function AppealForm({
  marks,
  markId,
  setMarkId,
  reason,
  setReason,
  busy,
  onSubmit,
}: {
  marks: AppealMarkOption[];
  markId: string;
  setMarkId: (value: string) => void;
  reason: string;
  setReason: (value: string) => void;
  busy: boolean;
  onSubmit: (event: FormEvent) => void;
}) {
  return (
    <Localized>
      <form onSubmit={onSubmit} className="mt-5 grid gap-4 border-t pt-5">
        <div className="space-y-2">
          <Label htmlFor="appeal-mark">Published mark to review</Label>
          <select
            id="appeal-mark"
            value={markId}
            onChange={(event) => setMarkId(event.target.value)}
            required
            className="h-11 w-full rounded-md border bg-white px-3 text-sm"
          >
            <option value="">Choose an open examination and subject</option>
            {marks.map((mark) => (
              <option key={mark.markId} value={mark.markId}>
                {mark.examination} · {mark.subject} · {mark.score}/{mark.maxMarks} ·{" "}
                {mark.academicYear}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="appeal-reason">Explain why you believe this mark is incorrect</Label>
          <Textarea
            id="appeal-reason"
            minLength={10}
            maxLength={2000}
            rows={5}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe the mark you are questioning and the reason for your request."
            required
          />
          <p className="text-right text-xs text-slate-500">{reason.length}/2,000</p>
        </div>
        <Button
          type="submit"
          disabled={busy || !markId || reason.trim().length < 10}
          className="w-fit"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
            </>
          ) : (
            "Submit appeal"
          )}
        </Button>
      </form>
    </Localized>
  );
}

function WindowBadge({ status }: { status: PublicAppealWindow["status"] }) {
  const open = status === "open";
  return (
    <Localized>
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${open ? "bg-emerald-100 text-emerald-800" : status === "upcoming" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${open ? "bg-emerald-600" : status === "upcoming" ? "bg-amber-500" : "bg-slate-400"}`}
        />
        {status}
      </span>
    </Localized>
  );
}

function formatDate(value: string, language: "en" | "rw") {
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(language === "rw" ? "rw-RW" : "en", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(date);
}
