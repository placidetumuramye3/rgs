import { Printer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StudentResults } from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

export function ResultsReport({ report }: { report: StudentResults }) {
  const totalScore = report.results.reduce((sum, item) => sum + item.score, 0);
  const totalMaximum = report.results.reduce((sum, item) => sum + item.maxMarks, 0);
  const overall = totalMaximum ? (totalScore / totalMaximum) * 100 : 0;
  const bestSubject = [...report.results].sort((a, b) => b.percentage - a.percentage)[0];

  return (
    <Localized>
      <article className="overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-sm print:rounded-none print:border-0 print:shadow-none">
        <header className="bg-emerald-950 px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">
                Ruhuha Green Star
              </p>
              <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Examination results</h2>
              <p className="mt-2 text-sm text-emerald-100">
                {report.student.fullName} · {report.student.code}
              </p>
              <p className="mt-1 text-sm text-emerald-100">
                {report.enrollment.className} · {report.enrollment.academicYear} ·{" "}
                {report.enrollment.term}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              className="gap-2 print:hidden"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" /> Print / Save as PDF
            </Button>
          </div>
        </header>

        <div className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[230px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <section className="rounded-2xl bg-emerald-50 p-5 text-center">
              <div className="mx-auto grid h-28 w-28 place-items-center rounded-full border-[9px] border-emerald-500 bg-white text-emerald-950">
                <div>
                  <strong className="block text-2xl">{overall.toFixed(1)}%</strong>
                  <span className="text-[10px] font-bold uppercase tracking-wider">Overall</span>
                </div>
              </div>
              <p className="mt-4 text-sm font-semibold text-emerald-950">
                {report.results.length} subject{report.results.length === 1 ? "" : "s"} reported
              </p>
            </section>
            {bestSubject && (
              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Trophy className="h-4 w-4 text-amber-500" /> Best subject
                </div>
                <p className="mt-2 font-semibold text-slate-900">{bestSubject.subject}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {bestSubject.percentage}%
                  {bestSubject.grade ? ` · Grade ${bestSubject.grade}` : ""}
                </p>
              </section>
            )}
          </aside>

          <section className="min-w-0 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Performance summary
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">Subject results</h3>
              </div>
              <span className="text-xs text-slate-500">
                {report.results.length} result{report.results.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-emerald-50 text-[11px] uppercase tracking-wider text-emerald-950">
                  <tr>
                    <th className="px-4 py-3">Examination / subject</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Percent</th>
                    <th className="px-4 py-3">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {report.results.map((item, index) => (
                    <tr
                      key={`${item.examination}-${item.subject}-${index}`}
                      className="border-t align-top"
                    >
                      <td className="px-4 py-3">
                        <span className="block text-xs text-slate-500">{item.examination}</span>
                        <span className="mt-1 block font-semibold text-slate-900">
                          {item.subject}
                        </span>
                        {item.remarks && (
                          <span className="mt-1 block max-w-md text-xs text-slate-500">
                            {item.remarks}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {item.score} / {item.maxMarks}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{item.percentage}%</td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-emerald-800">{item.grade ?? "—"}</span>
                        {item.gradeDescription && (
                          <span className="mt-1 block text-xs text-slate-500">
                            {item.gradeDescription}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!report.results.some((item) => item.grade) && (
              <p className="border-t px-4 py-3 text-xs text-slate-500">
                Grade bands have not been configured for this academic year.
              </p>
            )}
          </section>
        </div>
      </article>
    </Localized>
  );
}
