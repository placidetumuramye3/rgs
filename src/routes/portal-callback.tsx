import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { HeroSlideshow, portalHeroSlides } from "@/components/site/Site";
import { getBackendToken, getBackendUser } from "@/lib/backend-api";
import { PORTAL_HOME, RETURN_KEY, safeRedirectPath } from "@/lib/portal";
import { LanguageSelector, Localized } from "@/lib/i18n";

/**
 * Public landing point for the Google round trip. The browser session is set
 * by then, so this only has to confirm it and hand the user to their page.
 */
export const Route = createFileRoute("/portal-callback")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Signing in — Ruhuha Green Star School" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PortalCallback,
});

function PortalCallback() {
  const navigate = useNavigate();
  const [problem, setProblem] = useState(false);

  useEffect(() => {
    let active = true;

    const token = getBackendToken();
    if (!token) {
      setProblem(true);
      return () => {
        active = false;
      };
    }

    getBackendUser(token)
      .then(() => {
        if (!active) return;
        const stored = safeRedirectPath(sessionStorage.getItem(RETURN_KEY));
        sessionStorage.removeItem(RETURN_KEY);
        navigate({ href: stored ?? PORTAL_HOME, replace: true });
      })
      .catch(() => {
        if (active) setProblem(true);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <Localized>
      <HeroSlideshow
        slides={portalHeroSlides}
        label="School and learning photos"
        className="grid min-h-screen place-items-center px-6 text-center"
      >
        <div className="fixed right-4 top-4 z-50 rounded-lg bg-white/90 p-1 shadow">
          <LanguageSelector />
        </div>
        {problem ? (
          <div className="relative z-10 max-w-md rounded-2xl border bg-card/95 p-8 shadow-soft">
            <h1 className="text-2xl">Sign-in did not finish</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We could not confirm your account. Please try again.
            </p>
            <button
              type="button"
              onClick={() => navigate({ to: "/auth", search: {}, replace: true })}
              className="mt-6 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground"
            >
              Back to sign in
            </button>
          </div>
        ) : (
          <div className="relative z-10 flex items-center gap-3 rounded-2xl border bg-card/95 p-6 text-muted-foreground shadow-soft">
            <Loader2 className="h-5 w-5 animate-spin" />
            Signing you in…
          </div>
        )}
      </HeroSlideshow>
    </Localized>
  );
}
