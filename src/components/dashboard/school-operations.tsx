import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addExpense,
  addHostelAllocation,
  addHostelWelfare,
  addLibraryBook,
  createSchoolClass,
  endHostelAllocationRequest,
  getAcademicsWorkspace,
  getExpensesWorkspace,
  getFeesWorkspace,
  getHostelWorkspace,
  getLibraryWorkspace,
  issueLibraryBook,
  recordFeePayment,
  returnLibraryBook,
  type SchoolModuleData,
} from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

type Row = Record<string, string | number | null>;
type ModuleName = "Academics" | "Library" | "Inventory" | "Fees Collection" | "Hostel" | "Expense";

export function SchoolOperations({
  token,
  module,
  canManage,
  canManageClasses = false,
}: {
  token: string;
  module: ModuleName;
  canManage: boolean;
  canManageClasses?: boolean;
}) {
  const [data, setData] = useState<SchoolModuleData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response =
        module === "Academics"
          ? await getAcademicsWorkspace(token)
          : module === "Library"
            ? await getLibraryWorkspace(token)
            : module === "Fees Collection"
              ? await getFeesWorkspace(token)
              : module === "Hostel"
                ? await getHostelWorkspace(token)
                : module === "Expense"
                  ? await getExpensesWorkspace(token)
                  : {};
      setData(response);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : `Could not load ${module.toLowerCase()}.`,
      );
    } finally {
      setLoading(false);
    }
  }, [module, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submit(event: FormEvent, action: (form: HTMLFormElement) => Promise<unknown>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action(event.currentTarget as HTMLFormElement);
      setNotice("Saved successfully.");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this record.");
    } finally {
      setBusy(false);
    }
  }

  const rows = (key: string) => (Array.isArray(data[key]) ? (data[key] as Row[]) : []);
  const message = error || notice;

  return (
    <Localized>
      <section className="space-y-5" aria-labelledby="operations-title">
        <header className="rounded-3xl bg-emerald-950 px-6 py-7 text-white sm:px-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">
            School workspace
          </p>
          <h2 id="operations-title" className="mt-2 text-2xl font-extrabold">
            {module}
          </h2>
          <p className="mt-2 text-sm text-emerald-100">
            Records load from the school database. Actions are checked again by the API.
          </p>
        </header>
        {message && (
          <p
            role={error ? "alert" : "status"}
            className={`rounded-xl px-4 py-3 text-sm ${error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800"}`}
          >
            {message}
          </p>
        )}
        {loading ? (
          <p className="rounded-2xl border bg-white p-5 text-sm text-slate-500">Loading records…</p>
        ) : module === "Academics" ? (
          <div className="grid gap-4 xl:grid-cols-2">
            <DataTable
              title="Academic years"
              rows={rows("years")}
              columns={[
                ["name", "Year"],
                ["startDate", "Starts"],
                ["endDate", "Ends"],
                ["isCurrent", "Current"],
              ]}
            />
            <DataTable
              title="Terms"
              rows={rows("terms")}
              columns={[
                ["academicYear", "Year"],
                ["name", "Term"],
                ["startDate", "Starts"],
                ["endDate", "Ends"],
              ]}
            />
            {canManageClasses && (
              <form
                onSubmit={(event) =>
                  void submit(event, (form) =>
                    createSchoolClass(
                      token,
                      Object.fromEntries(new FormData(form)) as {
                        name: string;
                        section: string;
                        level: string;
                        smdsCodeSegment: string;
                      },
                    ),
                  )
                }
                className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2 xl:col-span-2 xl:grid-cols-5"
              >
                <h3 className="font-bold sm:col-span-2 xl:col-span-5">Create a class</h3>
                <Field
                  name="name"
                  label="Class name"
                  required
                  placeholder="For example Primary 1"
                />
                <Field name="section" label="Section / stream" placeholder="For example Blue" />
                <Field name="level" label="Level" required placeholder="For example Primary 1" />
                <Field
                  name="smdsCodeSegment"
                  label="Student code segment"
                  required
                  maxLength={10}
                  placeholder="For example P1B"
                />
                <div className="flex items-end">
                  <Button disabled={busy} className="w-full">
                    Create class
                  </Button>
                </div>
                <p className="text-xs text-slate-500 sm:col-span-2 xl:col-span-5">
                  Add a section or stream to distinguish groups, such as Primary 1 Blue and Primary
                  1 Green. The unique code is used for student codes and must use 1–10 letters or
                  numbers.
                </p>
              </form>
            )}
            <DataTable
              title="Classes"
              rows={rows("classes")}
              columns={[
                ["name", "Class"],
                ["level", "Level"],
                ["smdsCodeSegment", "Student code segment"],
                ["academicYear", "Current year"],
                ["students", "Students"],
              ]}
            />
            <DataTable
              title="Subjects"
              rows={rows("subjects")}
              columns={[
                ["code", "Code"],
                ["name", "Subject"],
                ["description", "Description"],
              ]}
            />
          </div>
        ) : module === "Library" ? (
          <div className="space-y-5">
            {canManage && (
              <div className="grid gap-5 lg:grid-cols-2">
                <form
                  onSubmit={(event) =>
                    void submit(event, (form) =>
                      addLibraryBook(token, Object.fromEntries(new FormData(form))),
                    )
                  }
                  className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"
                >
                  <h3 className="font-bold sm:col-span-2">Add a book</h3>
                  <Field name="title" label="Title" required />
                  <Field name="author" label="Author" />
                  <Field name="isbn" label="ISBN" />
                  <Field name="category" label="Category" />
                  <Field
                    name="copiesTotal"
                    label="Total copies"
                    type="number"
                    required
                    defaultValue="1"
                  />
                  <Button disabled={busy} className="self-end">
                    Add book
                  </Button>
                </form>
                <form
                  onSubmit={(event) =>
                    void submit(event, (form) =>
                      issueLibraryBook(token, Object.fromEntries(new FormData(form))),
                    )
                  }
                  className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-3"
                >
                  <h3 className="font-bold sm:col-span-3">Issue a book</h3>
                  <SelectField
                    name="bookId"
                    label="Book"
                    options={rows("books").map((r) => [String(r.id), String(r.title)])}
                  />
                  <SelectField
                    name="studentId"
                    label="Student"
                    options={rows("students").map((r) => [
                      String(r.id),
                      `${r.fullName} (${r.admissionNumber})`,
                    ])}
                  />
                  <Field name="dueAt" label="Due date" type="date" required />
                  <Button disabled={busy} className="sm:col-span-3">
                    Issue book
                  </Button>
                </form>
              </div>
            )}
            <DataTable
              title="Library catalogue"
              rows={rows("books")}
              columns={[
                ["title", "Title"],
                ["author", "Author"],
                ["category", "Category"],
                ["copiesAvailable", "Available"],
                ["copiesTotal", "Copies"],
              ]}
            />
            <DataTable
              title="Book loans"
              rows={rows("loans")}
              columns={[
                ["bookTitle", "Book"],
                ["studentName", "Student"],
                ["admissionNumber", "Admission no."],
                ["issuedAt", "Issued"],
                ["dueAt", "Due"],
                ["status", "Status"],
              ]}
              action={
                canManage
                  ? (row) => (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={row.status !== "borrowed" || busy}
                        onClick={() =>
                          void returnLibraryBook(token, Number(row.id))
                            .then(() => refresh())
                            .catch((e) => setError(e.message))
                        }
                      >
                        Return
                      </Button>
                    )
                  : undefined
              }
            />
          </div>
        ) : module === "Fees Collection" ? (
          <div className="space-y-5">
            {canManage && (
              <form
                onSubmit={(event) =>
                  void submit(event, (form) =>
                    recordFeePayment(token, Object.fromEntries(new FormData(form))),
                  )
                }
                className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-4"
              >
                <h3 className="font-bold sm:col-span-4">Record payment</h3>
                <SelectField
                  name="invoiceId"
                  label="Invoice"
                  options={rows("invoices")
                    .filter((r) => Number(r.balance) > 0)
                    .map((r) => [
                      String(r.id),
                      `${r.invoiceNumber} · ${r.studentName} · ${r.currency} ${r.balance}`,
                    ])}
                />
                <Field name="amount" label="Amount" type="number" required />
                <SelectField
                  name="method"
                  label="Method"
                  options={[
                    ["cash", "Cash"],
                    ["bank", "Bank"],
                    ["mobile_money", "Mobile money"],
                    ["other", "Other"],
                  ]}
                />
                <Field name="reference" label="Reference" />
                <Button disabled={busy} className="sm:col-span-4">
                  Save payment
                </Button>
              </form>
            )}
            <DataTable
              title="Student invoices"
              rows={rows("invoices")}
              columns={[
                ["invoiceNumber", "Invoice"],
                ["studentName", "Student"],
                ["admissionNumber", "Admission no."],
                ["issuedOn", "Issued"],
                ["dueDate", "Due"],
                ["totalAmount", "Total"],
                ["paidAmount", "Paid"],
                ["balance", "Balance"],
                ["status", "Status"],
              ]}
            />
            {canManage && (
              <DataTable
                title="Fee schedules"
                rows={rows("fees")}
                columns={[
                  ["name", "Fee"],
                  ["className", "Class"],
                  ["academicYear", "Year"],
                  ["term", "Term"],
                  ["amount", "Amount"],
                  ["currency", "Currency"],
                ]}
              />
            )}
          </div>
        ) : module === "Hostel" ? (
          <div className="space-y-5">
            {canManage && (
              <div className="grid gap-5 lg:grid-cols-2">
                <form
                  onSubmit={(event) =>
                    void submit(event, (form) =>
                      addHostelAllocation(token, Object.fromEntries(new FormData(form))),
                    )
                  }
                  className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"
                >
                  <h3 className="font-bold sm:col-span-2">Assign student</h3>
                  <SelectField
                    name="studentId"
                    label="Student"
                    options={rows("students").map((r) => [
                      String(r.id),
                      `${r.fullName} (${r.admissionNumber})`,
                    ])}
                  />
                  <SelectField
                    name="dormitoryId"
                    label="Dormitory"
                    options={rows("dormitories").map((r) => [
                      String(r.id),
                      `${r.name} · ${r.occupied}/${r.capacity}`,
                    ])}
                  />
                  <SelectField
                    name="academicYearId"
                    label="Academic year"
                    options={rows("years").map((r) => [String(r.id), String(r.name)])}
                  />
                  <Field name="startDate" label="Start date" type="date" required />
                  <Field name="bedLabel" label="Bed label" />
                  <Button disabled={busy}>Save placement</Button>
                </form>
                <form
                  onSubmit={(event) =>
                    void submit(event, (form) =>
                      addHostelWelfare(token, Object.fromEntries(new FormData(form))),
                    )
                  }
                  className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"
                >
                  <h3 className="font-bold sm:col-span-2">Welfare record</h3>
                  <SelectField
                    name="studentId"
                    label="Student"
                    options={rows("students").map((r) => [
                      String(r.id),
                      `${r.fullName} (${r.admissionNumber})`,
                    ])}
                  />
                  <SelectField
                    name="type"
                    label="Type"
                    options={[
                      ["observation", "Observation"],
                      ["incident", "Incident"],
                    ]}
                  />
                  <Field name="title" label="Title" required />
                  <Field name="followUp" label="Follow up" />
                  <label className="space-y-1 text-sm font-medium sm:col-span-2">
                    Details
                    <textarea
                      name="details"
                      required
                      className="min-h-20 w-full rounded-md border p-2"
                    />
                  </label>
                  <Button disabled={busy}>Save record</Button>
                </form>
              </div>
            )}
            <DataTable
              title="Dormitories"
              rows={rows("dormitories")}
              columns={[
                ["name", "Dormitory"],
                ["occupied", "Occupied"],
                ["capacity", "Capacity"],
              ]}
            />
            <DataTable
              title="Student placements"
              rows={rows("allocations")}
              columns={[
                ["studentName", "Student"],
                ["admissionNumber", "Admission no."],
                ["dormitory", "Dormitory"],
                ["bedLabel", "Bed"],
                ["startDate", "Start"],
                ["endDate", "End"],
              ]}
              action={
                canManage
                  ? (r) => (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!!r.endDate || busy}
                        onClick={() =>
                          void endHostelAllocationRequest(token, Number(r.id))
                            .then(() => refresh())
                            .catch((e) => setError(e.message))
                        }
                      >
                        End
                      </Button>
                    )
                  : undefined
              }
            />
            <DataTable
              title="Welfare notes"
              rows={rows("welfare")}
              columns={[
                ["studentName", "Student"],
                ["type", "Type"],
                ["title", "Title"],
                ["details", "Details"],
                ["recordedAt", "Recorded"],
                ["followUp", "Follow up"],
              ]}
            />
          </div>
        ) : module === "Expense" ? (
          <div className="space-y-5">
            {canManage && (
              <form
                onSubmit={(event) =>
                  void submit(event, (form) =>
                    addExpense(token, Object.fromEntries(new FormData(form))),
                  )
                }
                className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2 lg:grid-cols-5"
              >
                <h3 className="font-bold sm:col-span-5">Record expense</h3>
                <Field name="description" label="Description" required />
                <Field name="category" label="Category" required />
                <Field name="amount" label="Amount" type="number" required />
                <Field name="currency" label="Currency" defaultValue="RWF" required />
                <Field name="date" label="Date" type="date" required />
                <Button disabled={busy} className="lg:col-span-5">
                  Save expense
                </Button>
              </form>
            )}
            <DataTable
              title="Expenses"
              rows={rows("expenses")}
              columns={[
                ["date", "Date"],
                ["description", "Description"],
                ["category", "Category"],
                ["amount", "Amount"],
                ["currency", "Currency"],
                ["recordedBy", "Recorded by"],
              ]}
            />
          </div>
        ) : (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <h3 className="font-bold text-amber-950">Inventory database is not set up</h3>
            <p className="mt-2 text-sm text-amber-900">
              This project’s live MySQL database has no inventory table. Lovable manages database
              schema changes for this project, so inventory records cannot be saved until its schema
              is added there.
            </p>
          </section>
        )}
      </section>
    </Localized>
  );
}

function Field({
  name,
  label,
  type = "text",
  required = false,
  defaultValue,
  maxLength,
  placeholder,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <Localized>
      <div className="space-y-1">
        <Label htmlFor={name}>{label}</Label>
        <Input
          id={name}
          name={name}
          type={type}
          required={required}
          defaultValue={defaultValue}
          maxLength={maxLength}
          placeholder={placeholder}
        />
      </div>
    </Localized>
  );
}

function SelectField({
  name,
  label,
  options,
}: {
  name: string;
  label: string;
  options: string[][];
}) {
  return (
    <Localized>
      <div className="space-y-1">
        <Label htmlFor={name}>{label}</Label>
        <select
          id={name}
          name={name}
          required
          className="h-10 w-full rounded-md border bg-white px-3 text-sm"
        >
          <option value="">Choose…</option>
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>
    </Localized>
  );
}

function DataTable({
  title,
  rows,
  columns,
  action,
}: {
  title: string;
  rows: Row[];
  columns: [string, string][];
  action?: (row: Row) => React.ReactNode;
}) {
  return (
    <Localized>
      <section className="overflow-hidden rounded-2xl border bg-white">
        <h3 className="px-5 py-4 font-bold text-slate-900">{title}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                {columns.map(([, label]) => (
                  <th key={label} className="px-4 py-3 font-semibold">
                    {label}
                  </th>
                ))}
                {action && <th className="px-4 py-3">Action</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={String(row.id ?? index)} className="border-t">
                  {columns.map(([key]) => (
                    <td key={key} className="px-4 py-3 text-slate-700">
                      {String(row[key] ?? "—")}
                    </td>
                  ))}
                  {action && <td className="px-4 py-3">{action(row)}</td>}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={columns.length + Number(!!action)}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </Localized>
  );
}
