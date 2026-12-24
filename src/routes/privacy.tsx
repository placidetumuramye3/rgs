import { createFileRoute } from "@tanstack/react-router";
import { PageShell, seo } from "@/components/site/Site";

export const Route = createFileRoute("/privacy")({
  head: () => seo("Privacy policy", "How Ruhuha Green Star School handles personal information."),
  component: Privacy,
});

const sections = [
  [
    "Information we collect",
    "We collect information you provide through admission and contact forms, such as names, phone numbers and email addresses, and student records needed for school administration.",
  ],
  [
    "How we use it",
    "Information is used only to process admissions, communicate with families, manage academic records and improve our services.",
  ],
  [
    "Sharing",
    "We do not sell personal data. Information is shared only with authorised staff and, where required, education authorities.",
  ],
  ["Security", "Access to records is restricted by role, and data is stored on secure systems."],
  [
    "Your rights",
    "Parents and students may request access to or correction of their information by contacting the school office.",
  ],
];

function Privacy() {
  return (
    <PageShell eyebrow="Legal" title="Privacy policy" intro="Last updated November 2026.">
      <div className="max-w-3xl space-y-8">
        {sections.map(([h, p]) => (
          <section key={h}>
            <h2 className="text-2xl">{h}</h2>
            <p className="mt-2 text-muted-foreground">{p}</p>
          </section>
        ))}
      </div>
    </PageShell>
  );
}
