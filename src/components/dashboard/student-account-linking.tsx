import { useCallback, useEffect, useState } from "react";
import { Link2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getStudentAccountLinks, linkStudentAccount } from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

type LinkData = Awaited<ReturnType<typeof getStudentAccountLinks>>;

export function StudentAccountLinking({ token }: { token: string }) {
  const [data, setData] = useState<LinkData | null>(null);
  const [selection, setSelection] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getStudentAccountLinks(token);
      setData(response);
      setSelection(
        Object.fromEntries(
          response.students.map((student) => [
            student.id,
            student.userId ? String(student.userId) : "",
          ]),
        ),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load student account links.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function save(studentId: number) {
    setBusyId(studentId);
    setMessage("");
    setError("");
    try {
      const result = await linkStudentAccount(
        token,
        studentId,
        selection[studentId] ? Number(selection[studentId]) : null,
      );
      setMessage(result.message);
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not save the student account link.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Localized>
      <section className="rounded-3xl border bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-800">
              <Link2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">Link student login accounts</h3>
              <p className="text-sm text-slate-600">
                A student account can access results for only one linked student record.
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        </div>
        {message && (
          <p
            role="status"
            className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          >
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {loading && (
          <p className="mt-5 flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading student records…
          </p>
        )}
        {!loading && data && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-3">Student</th>
                  <th className="px-3 py-3">Admission number</th>
                  <th className="px-3 py-3">Student login account</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((student) => (
                  <tr key={student.id} className="border-t">
                    <td className="px-3 py-3 font-medium">
                      {student.firstName} {student.lastName}
                    </td>
                    <td className="px-3 py-3 text-slate-600">{student.admissionNumber}</td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Student account for ${student.firstName} ${student.lastName}`}
                        value={selection[student.id] ?? ""}
                        onChange={(event) =>
                          setSelection((current) => ({
                            ...current,
                            [student.id]: event.target.value,
                          }))
                        }
                        className="h-10 w-full rounded-md border bg-white px-3 text-sm"
                      >
                        <option value="">No linked account</option>
                        {data.accounts.map((account) => (
                          <option
                            key={account.id}
                            value={account.id}
                            disabled={
                              account.linkedStudentId !== null &&
                              account.linkedStudentId !== student.id
                            }
                          >
                            {account.fullName} · {account.email}
                            {account.linkedStudentId === student.id
                              ? " · currently linked"
                              : account.linkedStudentId !== null
                                ? " · linked to another student"
                                : ""}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3">
                      <Button
                        size="sm"
                        disabled={
                          busyId === student.id ||
                          (selection[student.id] ?? "") ===
                            (student.userId ? String(student.userId) : "")
                        }
                        onClick={() => void save(student.id)}
                      >
                        {busyId === student.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Save link"
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
                {!data.students.length && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-slate-500">
                      No student records are available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Localized>
  );
}
