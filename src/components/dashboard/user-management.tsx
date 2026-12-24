import { useEffect, useState, type FormEvent } from "react";
import { LoaderCircle, ShieldCheck, UserPlus, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createManagedUser,
  getManagedUsers,
  type AssignableRole,
  type ManagedUser,
} from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

type NewUserForm = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: string;
};
const blankForm: NewUserForm = { fullName: "", email: "", phone: "", password: "", role: "" };
const inputClass =
  "mt-1.5 h-11 rounded-xl border-slate-200 bg-white px-3 text-sm focus-visible:ring-blue-100";
const labelClass = "text-xs font-semibold text-slate-700";

function readableRole(role: string) {
  return role
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function UserManagement({ token }: { token: string | null }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<AssignableRole[]>([]);
  const [form, setForm] = useState<NewUserForm>(blankForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) {
      setError("Your administrator session is missing. Sign in again to manage users.");
      setLoading(false);
      return;
    }

    let active = true;
    getManagedUsers(token)
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setRoles(data.roles);
        setForm((current) => ({ ...current, role: current.role || data.roles[0]?.name || "" }));
      })
      .catch((loadError) => {
        if (active)
          setError(loadError instanceof Error ? loadError.message : "Could not load users.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  function updateForm<K extends keyof NewUserForm>(key: K, value: NewUserForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setSuccess("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await createManagedUser(token, form);
      setUsers((current) => [result.user, ...current]);
      setForm({ ...blankForm, role: form.role });
      setSuccess(`${result.message} Share the temporary password with the new user securely.`);
    } catch (createError) {
      setError(
        createError instanceof Error ? createError.message : "Could not create this user account.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Localized>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
              Access management
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
              Users &amp; roles
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Create school accounts and choose what role each account receives.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Role protected
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {error}
          </div>
        )}
        {success && (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 md:p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900">Add a user</h3>
              <p className="text-xs text-slate-500">
                The user can sign in with the email and password you create.
              </p>
            </div>
          </div>
          {loading ? (
            <div className="flex min-h-24 items-center justify-center gap-2 text-sm text-slate-500">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Loading roles…
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <label className={labelClass}>
                Full name <span className="text-rose-500">*</span>
                <Input
                  required
                  minLength={2}
                  maxLength={160}
                  value={form.fullName}
                  onChange={(event) => updateForm("fullName", event.target.value)}
                  placeholder="Enter the user's name"
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Email address <span className="text-rose-500">*</span>
                <Input
                  required
                  type="email"
                  maxLength={190}
                  autoComplete="off"
                  value={form.email}
                  onChange={(event) => updateForm("email", event.target.value)}
                  placeholder="name@example.com"
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Phone number
                <Input
                  type="tel"
                  maxLength={30}
                  value={form.phone}
                  onChange={(event) => updateForm("phone", event.target.value)}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Initial password <span className="text-rose-500">*</span>
                <Input
                  required
                  type="password"
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => updateForm("password", event.target.value)}
                  placeholder="At least 12 characters"
                  className={inputClass}
                />
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  Give the user this password privately.
                </span>
              </label>
              <label className={labelClass}>
                Account role <span className="text-rose-500">*</span>
                <select
                  required
                  value={form.role}
                  onChange={(event) => updateForm("role", event.target.value)}
                  className={`${inputClass} w-full`}
                >
                  {roles.length === 0 && <option value="">No roles available</option>}
                  {roles.map((role) => (
                    <option key={role.name} value={role.name}>
                      {readableRole(role.name)}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] font-normal text-slate-500">
                  {roles.find((role) => role.name === form.role)?.description ??
                    "Choose the access this user needs."}
                </span>
              </label>
              <div className="flex items-end">
                <Button
                  type="submit"
                  disabled={saving || !form.role}
                  className="h-11 w-full rounded-xl bg-blue-700 font-semibold hover:bg-blue-800 md:w-auto md:px-5"
                >
                  {saving ? (
                    <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="mr-2 h-4 w-4" />
                  )}
                  {saving ? "Creating account…" : "Create user"}
                </Button>
              </div>
            </form>
          )}
          <p className="mt-5 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
            School administrators can add school users. Only a master administrator can assign the
            School Administrator or Master Administrator roles.
          </p>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 md:px-7">
            <div>
              <h3 className="font-bold text-slate-900">School accounts</h3>
              <p className="mt-1 text-xs text-slate-500">
                Roles determine which protected school areas an account can access.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              <Users className="h-3.5 w-3.5" />
              {users.length}
            </span>
          </div>
          {loading ? (
            <div className="flex min-h-32 items-center justify-center gap-2 text-sm text-slate-500">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Loading users…
            </div>
          ) : users.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No school accounts found</p>
              <p className="mt-1 text-xs text-slate-500">Create a user above to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 md:px-7">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                    <tr key={user.id} className="align-middle hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 md:px-7">
                        <span className="block font-semibold text-slate-800">{user.fullName}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{user.email}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {user.roles.length ? (
                            user.roles.map((role) => (
                              <span
                                key={role}
                                className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700"
                              >
                                {readableRole(role)}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">No role assigned</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">{user.phone || "—"}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${user.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
                        >
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </Localized>
  );
}

export { UserManagement };
