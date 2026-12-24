import { useEffect, useState, type FormEvent } from "react";
import { Globe, Image as ImageIcon, LoaderCircle, Save, School } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getSchoolSettings, saveSchoolSettings, type SchoolSettings } from "@/lib/backend-api";
import { Localized } from "@/lib/i18n";

const emptySettings: SchoolSettings = {
  school_name: "",
  logo_url: null,
  address: null,
  phone: null,
  email: null,
  motto: null,
  mission: null,
  academic_year: null,
  academic_year_start: null,
  academic_year_end: null,
  website_url: null,
};

const inputClass =
  "mt-1.5 h-11 rounded-xl border-slate-200 bg-white px-3 text-sm focus-visible:ring-blue-100";
const labelClass = "text-xs font-semibold text-slate-700";

function normalizeSettings(settings: SchoolSettings): SchoolSettings {
  return {
    ...emptySettings,
    ...settings,
    academic_year_start: settings.academic_year_start?.slice(0, 10) || null,
    academic_year_end: settings.academic_year_end?.slice(0, 10) || null,
  };
}

export function SchoolInformationSettings({ token }: { token: string | null }) {
  const [settings, setSettings] = useState<SchoolSettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!token) {
      setError("Your administrator session is missing. Sign in again to manage school settings.");
      setLoading(false);
      return;
    }

    let active = true;
    getSchoolSettings(token)
      .then((data) => {
        if (active) setSettings(normalizeSettings(data));
      })
      .catch((loadError) => {
        if (active)
          setError(
            loadError instanceof Error ? loadError.message : "Could not load school settings.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  function change<K extends keyof SchoolSettings>(key: K, value: SchoolSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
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
      const result = await saveSchoolSettings(token, settings);
      setSettings(normalizeSettings(result.settings));
      setSuccess(result.message);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save school settings.");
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
              Website settings
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
              School information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage the official details shown across your school website.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
            <School className="h-3.5 w-3.5" /> Official school profile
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

        {loading ? (
          <div className="flex min-h-48 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" /> Loading school information…
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 md:p-7">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <School className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-bold text-slate-900">School identity</h3>
                  <p className="text-xs text-slate-500">
                    Name and logo used to identify your school.
                  </p>
                </div>
              </div>
              <div className="grid gap-5 md:grid-cols-[1fr_1.3fr]">
                <label className={labelClass}>
                  School name <span className="text-rose-500">*</span>
                  <Input
                    required
                    maxLength={200}
                    value={settings.school_name}
                    onChange={(event) => change("school_name", event.target.value)}
                    placeholder="Ruhuha Green Star"
                    className={inputClass}
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-[1fr_112px]">
                  <label className={labelClass}>
                    School logo URL
                    <Input
                      type="url"
                      value={settings.logo_url ?? ""}
                      onChange={(event) => change("logo_url", event.target.value || null)}
                      placeholder="https://example.com/school-logo.png"
                      className={inputClass}
                    />
                    <span className="mt-1 block text-[11px] font-normal text-slate-500">
                      Use a public image link so the website can display it.
                    </span>
                  </label>
                  <div className="flex h-[76px] items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 sm:mt-5">
                    {settings.logo_url ? (
                      <img
                        src={settings.logo_url}
                        alt="School logo preview"
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-400">
                        <ImageIcon className="h-5 w-5" />
                        <span className="text-[10px]">Logo preview</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 md:p-7">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
                  <Globe className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-bold text-slate-900">Address and contacts</h3>
                  <p className="text-xs text-slate-500">
                    How families and visitors can reach the school.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className={`${labelClass} md:col-span-2`}>
                  School address
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    value={settings.address ?? ""}
                    onChange={(event) => change("address", event.target.value || null)}
                    placeholder="Street, village, sector, district, province"
                    className="mt-1.5 min-h-20 rounded-xl border-slate-200 bg-white text-sm focus-visible:ring-blue-100"
                  />
                </label>
                <label className={labelClass}>
                  Phone number
                  <Input
                    type="tel"
                    maxLength={50}
                    value={settings.phone ?? ""}
                    onChange={(event) => change("phone", event.target.value || null)}
                    placeholder="+250 …"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  School email
                  <Input
                    type="email"
                    maxLength={255}
                    value={settings.email ?? ""}
                    onChange={(event) => change("email", event.target.value || null)}
                    placeholder="info@school.rw"
                    className={inputClass}
                  />
                </label>
                <label className={`${labelClass} md:col-span-2`}>
                  School website URL
                  <Input
                    type="url"
                    maxLength={500}
                    value={settings.website_url ?? ""}
                    onChange={(event) => change("website_url", event.target.value || null)}
                    placeholder="https://www.example.com"
                    className={inputClass}
                  />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 md:p-7">
              <div className="mb-5">
                <h3 className="font-bold text-slate-900">Motto and mission</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Share the school’s values and purpose.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className={labelClass}>
                  School motto
                  <Input
                    maxLength={500}
                    value={settings.motto ?? ""}
                    onChange={(event) => change("motto", event.target.value || null)}
                    placeholder="Enter the official school motto"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  School mission
                  <Textarea
                    rows={3}
                    maxLength={5000}
                    value={settings.mission ?? ""}
                    onChange={(event) => change("mission", event.target.value || null)}
                    placeholder="Describe the school’s mission"
                    className="mt-1.5 min-h-28 rounded-xl border-slate-200 bg-white text-sm focus-visible:ring-blue-100"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 md:p-7">
              <div className="mb-5">
                <h3 className="font-bold text-slate-900">Academic year</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Set the current academic year and its dates.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <label className={labelClass}>
                  Academic year
                  <Input
                    maxLength={100}
                    value={settings.academic_year ?? ""}
                    onChange={(event) => change("academic_year", event.target.value || null)}
                    placeholder="2026"
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Start date
                  <Input
                    type="date"
                    value={settings.academic_year_start ?? ""}
                    onChange={(event) => change("academic_year_start", event.target.value || null)}
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  End date
                  <Input
                    type="date"
                    value={settings.academic_year_end ?? ""}
                    onChange={(event) => change("academic_year_end", event.target.value || null)}
                    className={inputClass}
                  />
                </label>
              </div>
            </section>

            <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg shadow-slate-900/5 backdrop-blur">
              <p className="px-2 text-xs text-slate-500">
                Changes are saved to your MySQL school settings.
              </p>
              <Button
                type="submit"
                disabled={saving || !settings.school_name.trim()}
                className="h-10 rounded-xl bg-blue-700 px-5 font-semibold hover:bg-blue-800"
              >
                {saving ? (
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {saving ? "Saving…" : "Save school information"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Localized>
  );
}
