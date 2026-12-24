import { createFileRoute } from "@tanstack/react-router";
import { PageShell, seo, Card } from "@/components/site/Site";

export const Route = createFileRoute("/leadership")({
  head: () => seo("School leadership", "Meet the leadership team of Ruhuha Green Star School."),
  component: Leadership,
});

const team: [string, string][] = [
  ["Dr. Jean Mugisha", "Head Teacher"],
  ["Mrs. Alice Uwase", "Deputy Head, Academics"],
  ["Mr. Eric Habimana", "Deputy Head, Discipline"],
  ["Ms. Grace Ingabire", "Director of Studies"],
  ["Mr. Patrick Nkusi", "Head of Technical Trades"],
  ["Mrs. Diane Mukamana", "Bursar"],
];

function Leadership() {
  return (
    <PageShell
      eyebrow="Leadership"
      title="The team behind our school"
      intro="Experienced educators committed to every student's success."
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {team.map(([n, r]) => (
          <Card key={n} className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent-soft font-display text-xl text-accent">
              {n
                .split(" ")
                .slice(-2)
                .map((p) => p[0] ?? "")
                .join("")}
            </span>
            <div>
              <div className="font-semibold">{n}</div>
              <div className="text-sm text-muted-foreground">{r}</div>
            </div>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
