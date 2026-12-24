import { createFileRoute } from "@tanstack/react-router";
import { PageShell, seo } from "@/components/site/Site";

export const Route = createFileRoute("/faq")({
  head: () =>
    seo(
      "Frequently asked questions",
      "Answers to common questions about admissions and school life.",
    ),
  component: Faq,
});

const qs = [
  [
    "Which classes does the school serve?",
    "Ruhuha Green Star School serves learners from baby class through Primary Six.",
  ],
  [
    "Where is the school located?",
    "The school is in Ruhuha Village, Kabarore Sector, Gatsibo District, Eastern Province, Rwanda.",
  ],
  [
    "How do I learn about admission?",
    "Visit the admissions page or contact the school to discuss available classes and next steps.",
  ],
  [
    "Can parents check student results online?",
    "Parents with a linked account can sign in to the school portal to view their child's available results.",
  ],
];

function Faq() {
  return (
    <PageShell eyebrow="FAQ" title="Frequently asked questions">
      <div className="max-w-3xl divide-y rounded-2xl border bg-card">
        {qs.map(([q, a]) => (
          <details key={q} className="group p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
              {q}
              <span className="text-xl text-accent transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </PageShell>
  );
}
