import { createFileRoute } from "@tanstack/react-router";
import { PageShell, seo, Card } from "@/components/site/Site";

export const Route = createFileRoute("/programs")({
  head: () => seo("Programs", "Learning programs offered from baby class through Primary Six."),
  component: Programs,
});

const groups = [
  {
    h: "Science combinations",
    items: [
      "PCM — Physics, Chemistry, Mathematics",
      "PCB — Physics, Chemistry, Biology",
      "MCB — Mathematics, Chemistry, Biology",
      "MPC — Mathematics, Physics, Computer Science",
    ],
  },
  {
    h: "Arts & humanities",
    items: [
      "HEG — History, Economics, Geography",
      "MEG — Mathematics, Economics, Geography",
      "LKK — Literature, Kinyarwanda, Kiswahili",
    ],
  },
  {
    h: "Technical trades",
    items: [
      "Software Development",
      "Computer Systems & Networking",
      "Electrical Technology",
      "Building Construction",
      "Automobile Technology",
    ],
  },
];

function Programs() {
  return (
    <PageShell
      eyebrow="Trades & programs"
      title="Find the path that fits you"
      intro="Every program combines theory, practical work and an internship in the final year."
    >
      <div className="grid gap-5 lg:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.h}>
            <h2 className="text-2xl">{g.h}</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {g.items.map((i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {i}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </PageShell>
  );
}
