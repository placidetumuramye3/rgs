import { createFileRoute } from "@tanstack/react-router";
import { Target, Eye, Heart } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";

export const Route = createFileRoute("/mission")({
  head: () =>
    seo("Mission & vision", "The mission, vision and values of Ruhuha Green Star School."),
  component: Mission,
});

const values = ["Integrity", "Excellence", "Innovation", "Respect", "Teamwork", "Service"];

function Mission() {
  return (
    <PageShell eyebrow="Mission & vision" title="What guides us every day">
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <Target className="h-7 w-7 text-accent" />
          <h2 className="mt-4 text-2xl">Our mission</h2>
          <p className="mt-3 text-muted-foreground">
            To provide quality, practical and values-based education that equips every learner with
            knowledge, skills and character to succeed and serve.
          </p>
        </Card>
        <Card>
          <Eye className="h-7 w-7 text-accent" />
          <h2 className="mt-4 text-2xl">Our vision</h2>
          <p className="mt-3 text-muted-foreground">
            To be a leading smart school in the region, producing innovative, responsible and
            globally competitive citizens.
          </p>
        </Card>
      </div>
      <h2 className="mt-16 text-3xl">Core values</h2>
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-6">
        {values.map((v) => (
          <Card key={v} className="text-center">
            <Heart className="mx-auto h-5 w-5 text-accent" />
            <div className="mt-2 font-semibold">{v}</div>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
