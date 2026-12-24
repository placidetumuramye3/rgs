import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";
import lab from "@/assets/ict-lab.jpg";

export const Route = createFileRoute("/about")({
  head: () =>
    seo("About us", "Learn about Ruhuha Green Star School in Ruhuha Village, Gatsibo District."),
  component: About,
});

const links = [
  {
    to: "/history",
    t: "Our school",
    d: "Learn about the children and community at the heart of the school.",
  },
  { to: "/mission", t: "Mission & vision", d: "What we stand for and where we are going." },
  { to: "/leadership", t: "School leadership", d: "Meet the people who guide our school." },
] as const;

function About() {
  return (
    <PageShell
      eyebrow="About us"
      title="A strong start for every learner"
      intro="Ruhuha Green Star School welcomes learners from baby class through Primary Six, building the knowledge, confidence and care children need to thrive."
    >
      <img
        src={lab}
        alt="Students learning in the ICT lab"
        loading="lazy"
        width={1200}
        height={912}
        className="aspect-[21/9] w-full rounded-3xl object-cover shadow-soft"
      />
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        {links.map((l) => (
          <Link key={l.to} to={l.to}>
            <Card className="h-full transition hover:-translate-y-1 hover:shadow-soft">
              <h3 className="text-xl">{l.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{l.d}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-accent">
                Read more <ArrowRight className="h-4 w-4" />
              </span>
            </Card>
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
