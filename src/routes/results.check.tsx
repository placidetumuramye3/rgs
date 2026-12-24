import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResultsReport } from "@/components/results/results-report";
import { getPublishedResultTerms, getStudentResults, type StudentResults } from "@/lib/backend-api";
import { LanguageSelector, Localized } from "@/lib/i18n";

export const Route = createFileRoute("/results/check")({
  head: () => ({
    meta: [{ title: "Check Results — Ruhuha Green Star" }, { name: "robots", content: "noindex" }],
  }),
  component: CheckResultsPage,
});

function CheckResultsPage() {
  const [code, setCode] = useState("");
  const [terms, setTerms] = useState<Awaited<ReturnType<typeof getPublishedResultTerms>>["terms"]>(
    [],
  );
  const [termId, setTermId] = useState("");
  const [report, setReport] = useState<StudentResults | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verifyStudent(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setTerms([]);
    setReport(null);
    try {
      const response = await getPublishedResultTerms(code.trim().toUpperCase());
      setTerms(response.terms);
      setTermId("");
      if (!response.terms.length)
        setError("No published results are available for this student yet.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not verify the student details.");
    } finally {
      setBusy(false);
    }
  }

  async function loadResults(event: FormEvent) {
    event.preventDefault();
    if (!termId) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      setReport(await getStudentResults(code.trim().toUpperCase(), Number(termId)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load published results.");
    } finally {
      setBusy(false);
    }
  }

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
              Official student portal
            </p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">Check your results</h1>
            <p className="mt-2 max-w-xl text-sm text-emerald-100">
              Enter your SMDS student code issued by Ruhuha Green Star School.
            </p>
          </header>
          <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <form
              onSubmit={verifyStudent}
              className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end"
            >
              <div className="space-y-2">
                <Label htmlFor="student-code">SMDS student code</Label>
                <Input
                  id="student-code"
                  placeholder="SMDS-2026-P2-0001"
                  autoComplete="username"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={busy || !code.trim()}
                className="gap-2 bg-emerald-800 hover:bg-emerald-900"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}{" "}
                Find results
              </Button>
            </form>
            {terms.length > 0 && (
              <form
                onSubmit={loadResults}
                className="mt-6 grid gap-3 border-t pt-5 sm:grid-cols-[1fr_auto] sm:items-end"
              >
                <label htmlFor="published-term" className="space-y-2 text-sm font-medium">
                  Academic year and term
                  <select
                    id="published-term"
                    value={termId}
                    onChange={(event) => {
                      setTermId(event.target.value);
                      setReport(null);
                    }}
                    required
                    className="h-10 w-full rounded-md border bg-white px-3 text-sm"
                  >
                    <option value="">Choose a published term</option>
                    {terms.map((item) => (
                      <option key={item.termId} value={item.termId}>
                        {item.academicYear} · {item.termName}
                      </option>
                    ))}
                  </select>
                </label>
                <Button type="submit" disabled={busy || !termId}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "View results"}
                </Button>
              </form>
            )}
            {error && (
              <p
                role="alert"
                className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {error}
              </p>
            )}
          </section>
          {report && (
            <div className="mt-6">
              <ResultsReport report={report} />
            </div>
          )}
          <p className="mt-5 text-center text-xs text-slate-500">
            Your SMDS code is used to find your published results.
          </p>
        </div>
      </main>
    </Localized>
  );
}
