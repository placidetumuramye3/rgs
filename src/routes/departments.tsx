import { createFileRoute } from "@tanstack/react-router";
import { FlaskConical, Calculator, Languages, Globe, Cpu, Wrench } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";

export const Route = createFileRoute("/departments")({
  head: () => seo("Departments", "Learning areas at Ruhuha Green Star School."),
  component: Departments,
});

const deps = [
  { i: FlaskConical, t: "Sciences", h: "Mrs. Claire Uwimana", s: "Physics, Chemistry, Biology" },
  { i: Calculator, t: "Mathematics", h: "Mr. David Kamanzi", s: "Mathematics, Statistics" },
  {
    i: Languages,
    t: "Languages",
    h: "Ms. Sarah Mutoni",
    s: "English, French, Kinyarwanda, Kiswahili",
  },
  { i: Globe, t: "Humanities", h: "Mr. Paul Rugema", s: "History, Geography, Economics" },
  { i: Cpu, t: "ICT", h: "Mr. Kevin Ndayishimiye", s: "Computer Science, Software, Networking" },
  {
    i: Wrench,
    t: "Technical Trades",
    h: "Mr. Patrick Nkusi",
    s: "Electrical, Construction, Automotive",
  },
];

function Departments() {
  return (
    <PageShell eyebrow="Departments" title="Six departments, one standard of excellence">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {deps.map(({ i: I, t, h, s }) => (
          <Card key={t}>
            <I className="h-7 w-7 text-accent" />
            <h2 className="mt-4 text-xl">{t}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{s}</p>
            <p className="mt-4 border-t pt-4 text-sm">
              <span className="text-muted-foreground">Head:</span> {h}
            </p>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
