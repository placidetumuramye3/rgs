import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultsReport } from "@/components/results/results-report";
import {
  getOwnResultTerms,
  getOwnResults,
  type PublishedResultTerms,
  type StudentResults,
} from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

export function StudentResultsPanel({ token }: { token: string }) {
  const [terms, setTerms] = useState<PublishedResultTerms["terms"]>([]);
  const [termId, setTermId] = useState("");
  const [report, setReport] = useState<StudentResults | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getOwnResultTerms(token)
      .then(({ terms: available }) => {
        if (!active) return;
        setTerms(available);
        if (!available.length) setError("No published results are available yet.");
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Could not load published terms.");
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function viewResults() {
    if (!termId) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      setReport(await getOwnResults(token, Number(termId)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load your results.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized>
      <section className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-emerald-950 p-6 text-white sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
              Student portal
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">My examination results</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100">
              Choose a published term to view your report from the school database.
            </p>
          </div>
          <Link
            to="/results/appeal"
            className="rounded-xl bg-lime-300 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-lime-200"
          >
            Appeal a mark
          </Link>
        </header>
        {terms.length > 0 && (
          <div className="flex flex-col gap-3 rounded-3xl border bg-white p-5 shadow-sm sm:flex-row sm:items-end">
            <label className="flex-1 space-y-2 text-sm font-medium text-slate-800">
              Academic year and term
              <select
                value={termId}
                onChange={(event) => {
                  setTermId(event.target.value);
                  setReport(null);
                }}
                className="h-11 w-full rounded-md border bg-white px-3 text-sm"
              >
                <option value="">Choose a published term</option>
                {terms.map((term) => (
                  <option key={term.termId} value={term.termId}>
                    {term.academicYear} · {term.termName}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => void viewResults()} disabled={busy || !termId}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "View results"}
            </Button>
          </div>
        )}
        {busy && !terms.length && (
          <div className="flex items-center gap-2 rounded-2xl border bg-white p-5 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading your results…
          </div>
        )}
        {error && (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {error}
          </p>
        )}
        {report && <ResultsReport report={report} />}
      </section>
    </Localized>
  );
}
