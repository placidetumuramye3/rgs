import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HeroSlideshow, portalHeroSlides } from "@/components/site/Site";
import { PORTAL_HOME, safeRedirectPath } from "@/lib/portal";
import { LanguageSelector, Localized } from "@/lib/i18n";
import {
  clearBackendToken,
  getBackendToken,
  getBackendUser,
  loginWithBackend,
  saveBackendToken,
} from "@/lib/backend-api";

const searchSchema = z.object({ redirect: z.string().optional() });

export const Route = createFileRoute("/auth")({
  // The session lives in browser storage, so this screen is client-only.
  ssr: false,
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Portal sign in — Ruhuha Green Star School" },
      {
        name: "description",
        content:
          "Sign in to the Ruhuha Green Star School portal for staff, students, parents and guardians.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const target = safeRedirectPath(redirect) ?? PORTAL_HOME;

  // Validate an existing MySQL API session before returning to the portal.
  useEffect(() => {
    let active = true;
    const token = getBackendToken();
    if (token) {
      getBackendUser(token)
        .then(() => {
          if (active) navigate({ href: target, replace: true });
        })
        .catch(() => clearBackendToken());
    }
    return () => {
      active = false;
    };
  }, [navigate, target]);

  async function handleSignIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await loginWithBackend(email, password);
      saveBackendToken(response.token);
      navigate({ href: target, replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Localized>
      <div className="relative grid min-h-screen lg:grid-cols-2">
        <div className="fixed right-4 top-4 z-50 rounded-lg bg-white/90 p-1 shadow">
          <LanguageSelector />
        </div>
        {/* Brand panel */}
        <HeroSlideshow
          slides={portalHeroSlides}
          label="School and learning photos"
          className="min-h-[240px] lg:min-h-screen"
        >
          <div className="relative z-10 flex h-full min-h-[240px] flex-col justify-between p-6 text-on-image lg:min-h-screen lg:p-10">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-on-image text-primary">
                <GraduationMark />
              </span>
              Ruhuha Green Star School
            </Link>
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest opacity-75">
                School portal
              </p>
              <h1 className="mt-4 max-w-md text-4xl leading-tight">
                One door for staff, students, parents and guardians.
              </h1>
              <p className="mt-4 max-w-sm opacity-80">
                Accounts are created by the school office. If you have not been given one yet,
                please call the school.
              </p>
            </div>
          </div>
        </HeroSlideshow>

        {/* Form panel */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
          <div className="mx-auto w-full max-w-sm">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" /> Back to the website
            </Link>

            <h2 className="mt-8 text-3xl">
              {mode === "signin" ? "Sign in to the portal" : "Reset your password"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "signin"
                ? "Use the email and password the school gave you."
                : "Contact the school office to reset a MySQL account password."}
            </p>

            {mode === "signin" ? (
              <form onSubmit={handleSignIn} className="mt-8 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="pl-9"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      className="pl-9"
                    />
                  </div>
                </div>

                <Button type="submit" disabled={busy} className="w-full gap-2 py-5">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Sign in
                  {!busy ? <ArrowRight className="h-4 w-4" /> : null}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                  }}
                  className="w-full text-center text-sm text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                >
                  Forgot your password?
                </button>
              </form>
            ) : (
              <div className="mt-8 rounded-2xl border bg-card p-6 text-sm">
                <p className="font-semibold">Password reset help</p>
                <p className="mt-2 text-muted-foreground">
                  Online password reset is not available for MySQL accounts yet. Please contact the
                  school office for help.
                </p>
                <button
                  type="button"
                  onClick={() => setMode("signin")}
                  className="mt-4 text-sm underline underline-offset-4"
                >
                  Back to sign in
                </button>
              </div>
            )}

            <p className="mt-8 text-center text-xs text-muted-foreground">
              Trouble signing in? Call the school office on +250 788 000 000.
            </p>
          </div>
        </div>
      </div>
    </Localized>
  );
}

function GraduationMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M22 10 12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c0 1 2.7 2.5 6 2.5s6-1.5 6-2.5v-5" />
    </svg>
  );
}
