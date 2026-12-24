import { createFileRoute } from "@tanstack/react-router";
import { PageShell, seo } from "@/components/site/Site";

export const Route = createFileRoute("/history")({
  head: () => seo("Our school", "The community and learning journey of Ruhuha Green Star School."),
  component: History,
});

const timeline = [
  [
    "Early learning",
    "Children begin building confidence, language, curiosity and early numeracy in baby class.",
  ],
  [
    "Growing together",
    "Learners develop a strong foundation through primary education and supportive guidance.",
  ],
  [
    "Primary Six",
    "The school prepares learners for their next step with knowledge, confidence and care.",
  ],
];

function History() {
  return (
    <PageShell
      eyebrow="Our school"
      title="A learning journey for every child"
      intro="Ruhuha Green Star School is part of the Ruhuha community, serving children from baby class through Primary Six."
    >
      <ol className="relative max-w-3xl border-l pl-8">
        {timeline.map(([y, t]) => (
          <li key={y} className="mb-10">
            <span className="absolute -left-[7px] mt-2 h-3.5 w-3.5 rounded-full bg-accent" />
            <div className="font-display text-3xl">{y}</div>
            <p className="mt-1 text-muted-foreground">{t}</p>
          </li>
        ))}
      </ol>
    </PageShell>
  );
}
