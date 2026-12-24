import { useEffect, useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Localized } from "@/lib/i18n";
import {
  getGuardianChildren,
  getGuardianChildResults,
  getGuardianChildTerms,
  type StudentResults,
} from "@/lib/backend-api";

type Child = { id: number; firstName: string; lastName: string; smdsCode: string | null };
type Term = { termId: number; termName: string; academicYearId: number; academicYear: string };

export function ParentResults({ token }: { token: string }) {
  const [children, setChildren] = useState<Child[]>([]);
  const [childId, setChildId] = useState("");
  const [terms, setTerms] = useState<Term[]>([]);
  const [termId, setTermId] = useState("");
  const [report, setReport] = useState<StudentResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getGuardianChildren(token)
      .then(({ children: linked }) => {
        if (!active) return;
        setChildren(linked);
        setChildId(linked[0] ? String(linked[0].id) : "");
        if (!linked.length) setError("No student is linked to this parent account yet.");
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Could not load linked students.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!childId) return;
    let active = true;
    setTerms([]);
    setTermId("");
    setReport(null);
    getGuardianChildTerms(token, Number(childId))
      .then(({ terms: available }) => {
        if (active) {
          setTerms(available);
          if (!available.length)
            setError("No published results are available for this student yet.");
          else setError("");
        }
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Could not load result terms.");
      });
    return () => {
      active = false;
    };
  }, [childId, token]);

  async function viewResults() {
    if (!childId || !termId) return;
    setLoading(true);
    setError("");
    setReport(null);
    try {
      setReport(await getGuardianChildResults(token, Number(childId), Number(termId)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load published results.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Localized>
      <section className="space-y-5">
        <header className="rounded-3xl bg-emerald-900 p-6 text-white">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
            Parent portal
          </p>
          <h2 className="mt-1 text-2xl font-bold">Children’s results</h2>
          <p className="mt-1 text-sm text-emerald-100">
            View published results for students linked to your account.
          </p>
        </header>
        {error && (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 rounded-3xl border bg-white p-5 sm:flex-row sm:items-end">
          <label className="flex-1 space-y-2 text-sm font-medium">
            Student
            <select
              value={childId}
              onChange={(event) => setChildId(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border px-3"
            >
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.firstName} {child.lastName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex-1 space-y-2 text-sm font-medium">
            Academic year and term
            <select
              value={termId}
              onChange={(event) => setTermId(event.target.value)}
              className="mt-1 h-10 w-full rounded-md border px-3"
            >
              <option value="">Choose published term</option>
              {terms.map((term) => (
                <option key={term.termId} value={term.termId}>
                  {term.academicYear} · {term.termName}
                </option>
              ))}
            </select>
          </label>
          <Button onClick={() => void viewResults()} disabled={loading || !termId}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "View results"}
          </Button>
        </div>
        {report && (
          <article className="rounded-3xl border bg-white p-6 shadow-sm print:border-0 print:shadow-none">
            <div className="flex flex-wrap justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                  Ruhuha Green Star
                </p>
                <h3 className="mt-2 text-2xl font-bold">{report.student.fullName}</h3>
                <p className="text-sm text-slate-600">
                  {report.student.code} · {report.enrollment.className} ·{" "}
                  {report.enrollment.academicYear} · {report.enrollment.term}
                </p>
              </div>
              <Button
                variant="outline"
                className="gap-2 print:hidden"
                onClick={() => window.print()}
              >
                <Printer className="h-4 w-4" /> Print / Save as PDF
              </Button>
            </div>
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-emerald-50">
                  <tr>
                    <th className="p-3">Exam</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Percent</th>
                    <th className="p-3">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {report.results.map((result, index) => (
                    <tr
                      key={`${result.examination}-${result.subject}-${index}`}
                      className="border-b"
                    >
                      <td className="p-3">{result.examination}</td>
                      <td className="p-3">{result.subject}</td>
                      <td className="p-3">
                        {result.score} / {result.maxMarks}
                      </td>
                      <td className="p-3">{result.percentage}%</td>
                      <td className="p-3">{result.grade ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        )}
      </section>
    </Localized>
  );
}
