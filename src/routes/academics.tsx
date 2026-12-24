import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, Clock, Award, Users } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";
import science from "@/assets/science-lab.jpg";

export const Route = createFileRoute("/academics")({
  head: () =>
    seo("Academics", "Learning from baby class through Primary Six at Ruhuha Green Star School."),
  component: Academics,
});

const levels = [
  {
    t: "Early learning",
    d: "Play-based experiences help children build language, early numeracy, confidence and curiosity.",
  },
  {
    t: "Primary school",
    d: "A broad foundation in literacy, mathematics, science, languages and social learning through Primary Six.",
  },
];
const facts = [
  { i: Users, v: "Every learner", l: "Personal growth" },
  { i: Clock, v: "Every day", l: "Curiosity & care" },
  { i: BookOpen, v: "Baby class", l: "Early learning" },
  { i: Award, v: "Primary Six", l: "Primary school" },
];

function Academics() {
  return (
    <PageShell
      eyebrow="Academics"
      title="Learning that grows with every child"
      intro="From the first classroom experiences through Primary Six, learners build strong foundations through caring guidance and active discovery."
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {facts.map(({ i: I, v, l }) => (
          <Card key={l}>
            <I className="h-5 w-5 text-accent" />
            <div className="mt-3 font-display text-2xl">{v}</div>
            <div className="text-sm text-muted-foreground">{l}</div>
          </Card>
        ))}
      </div>
      <div className="mt-12 grid items-center gap-10 md:grid-cols-2">
        <div className="space-y-5">
          {levels.map((l) => (
            <Card key={l.t}>
              <h2 className="text-2xl">{l.t}</h2>
              <p className="mt-2 text-muted-foreground">{l.d}</p>
            </Card>
          ))}
          <div className="flex gap-4 text-sm font-semibold text-accent">
            <Link to="/departments">Departments →</Link>
            <Link to="/programs">Trades & programs →</Link>
          </div>
        </div>
        <img
          src={science}
          alt="Students doing a chemistry experiment"
          loading="lazy"
          width={1200}
          height={912}
          className="aspect-[4/3] w-full rounded-3xl object-cover shadow-soft"
        />
      </div>
    </PageShell>
  );
}
