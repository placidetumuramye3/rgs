import { createFileRoute, Link } from "@tanstack/react-router";
import { FileCheck2 } from "lucide-react";
import { PageShell, seo, Card, btnCls } from "@/components/site/Site";

export const Route = createFileRoute("/requirements")({
  head: () => seo("Admission requirements", "Admission requirements for Ruhuha Green Star School."),
  component: Requirements,
});

const groups = [
  {
    h: "Early learning",
    items: [
      "Ask the school which early learning classes have places.",
      "Contact the school to confirm age and registration details.",
    ],
  },
  {
    h: "Primary classes",
    items: [
      "Share the learner’s latest school report, if available.",
      "Ask the school which class is appropriate for your child.",
    ],
  },
  {
    h: "Preparing to apply",
    items: [
      "Contact the school for the current document list.",
      "Confirm dates and registration steps with the school office.",
    ],
  },
];

function Requirements() {
  return (
    <PageShell eyebrow="Requirements" title="What you need to apply">
      <div className="grid gap-5 lg:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.h}>
            <h2 className="text-2xl">{g.h}</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {g.items.map((i) => (
                <li key={i} className="flex gap-2">
                  <FileCheck2 className="h-4 w-4 shrink-0 text-accent" />
                  {i}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <Link to="/admissions" className={`${btnCls} mt-10`}>
        Start your inquiry
      </Link>
    </PageShell>
  );
}
