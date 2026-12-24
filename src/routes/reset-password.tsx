import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HeroSlideshow, portalHeroSlides } from "@/components/site/Site";
import { LanguageSelector, Localized } from "@/lib/i18n";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Password help — Ruhuha Green Star" }, { name: "robots", content: "noindex" }],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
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
        <div className="relative z-10 max-w-md rounded-2xl border bg-card/95 p-8 shadow-soft">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-5 text-2xl">Password reset help</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Online password recovery is not available for school accounts yet. Please contact the
            school office to reset your password.
          </p>
          <Button asChild className="mt-6 gap-2">
            <Link to="/auth">
              <ArrowLeft className="h-4 w-4" /> Back to sign in
            </Link>
          </Button>
        </div>
      </HeroSlideshow>
    </Localized>
  );
}
