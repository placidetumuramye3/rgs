import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ArrowRight, BookOpenCheck, ClipboardList, GraduationCap, ShieldCheck } from "lucide-react";
import { LanguageSelector, Localized } from "@/lib/i18n";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Student Results Portal — Ruhuha Green Star" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResultsRouteContent,
});

function ResultsRouteContent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname === "/results" ? <ResultsPortalHome /> : <Outlet />;
}

function ResultsPortalHome() {
  return (
    <Localized>
      <main className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        <div className="fixed right-4 top-4 z-50 rounded-lg bg-white/90 p-1 shadow">
          <LanguageSelector />
        </div>
        <section className="relative overflow-hidden bg-emerald-950 px-5 pb-16 pt-7 text-white sm:px-8 sm:pb-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px)] [background-size:36px_36px]"
          />
          <div className="relative mx-auto max-w-6xl">
            <nav className="flex items-center justify-between">
              <Link
                to="/"
                className="flex items-center gap-3 rounded-full border border-emerald-300/30 bg-emerald-900/50 px-4 py-2.5 text-sm font-bold text-white"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-300 text-emerald-950">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <span>
                  RUHUHA <span className="text-emerald-200">GREEN STAR</span>
                </span>
              </Link>
              <div className="flex items-center gap-3">
                <Link
                  to="/auth"
                  search={{ redirect: "/dashboard" }}
                  className="rounded-full border border-emerald-200/40 px-4 py-2 text-sm font-semibold text-emerald-50 hover:bg-white/10"
                >
                  Log in
                </Link>
                <Link to="/" className="hidden text-sm text-emerald-100 hover:text-white sm:inline">
                  School website
                </Link>
              </div>
            </nav>
            <div className="mx-auto mt-14 max-w-3xl text-center sm:mt-20">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/30 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-100">
                <span className="h-2 w-2 rounded-full bg-lime-300" /> Official student portal
              </span>
              <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-6xl">
                Student <span className="text-lime-300">Results</span>
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base text-emerald-100 sm:text-lg">
                View published examination results and ask the school to review a mark.
              </p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  to="/results/check"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-lime-300 px-6 py-3.5 font-bold text-emerald-950 shadow-lg shadow-black/10 transition hover:bg-lime-200"
                >
                  Check results <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  to="/results/appeal"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/5 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
                >
                  <ClipboardList className="h-5 w-5" /> Appeal a mark
                </Link>
              </div>
              <p className="mt-5 text-xs text-emerald-200">
                You will need your permanent SMDS student code and 6-digit PIN.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8 sm:py-16">
          <div className="mb-6 flex items-center justify-between border-b border-emerald-900/15 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-800">
                What you can do here
              </p>
              <h2 className="mt-1 text-xl font-bold">A secure way to follow your results</h2>
            </div>
            <ShieldCheck className="hidden h-8 w-8 text-emerald-700 sm:block" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <PortalCard
              number="01"
              title="Check your results"
              body="Use your student code and PIN to see examination results published by the school."
              icon={<BookOpenCheck className="h-5 w-5" />}
            />
            <PortalCard
              number="02"
              title="Review your marks"
              body="Choose an examination and subject to see your score, percentage, and grade."
              icon={<GraduationCap className="h-5 w-5" />}
            />
            <PortalCard
              number="03"
              title="Request a mark review"
              body="During an open appeal period, explain which published mark you believe needs review."
              icon={<ClipboardList className="h-5 w-5" />}
            />
          </div>
        </section>
        <footer className="bg-emerald-950 px-5 py-5 text-center text-xs text-emerald-100">
          © {new Date().getFullYear()} Ruhuha Green Star School
        </footer>
      </main>
    </Localized>
  );
}

function PortalCard({
  number,
  title,
  body,
  icon,
}: {
  number: string;
  title: string;
  body: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between text-emerald-800">
        <span className="text-2xl font-extrabold text-slate-300">{number}</span>
        <span className="grid h-10 w-10 place-items-center rounded-full border border-emerald-200">
          {icon}
        </span>
      </div>
      <h3 className="mt-5 font-bold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-600">{body}</p>
    </article>
  );
}
