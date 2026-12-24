import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { PageShell, seo, Card, inputCls } from "@/components/site/Site";
import { newsItems } from "@/lib/school-data";

export const Route = createFileRoute("/news")({
  head: () =>
    seo("News & announcements", "Latest news and announcements from Ruhuha Green Star School."),
  component: News,
});

const cats = ["All", ...Array.from(new Set(newsItems.map((n) => n.cat)))];

function News() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const list = newsItems.filter(
    (n) =>
      (cat === "All" || n.cat === cat) &&
      (n.title + n.excerpt).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <PageShell eyebrow="News" title="News & announcements">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full px-4 py-1.5 text-sm transition ${cat === c ? "bg-primary text-primary-foreground" : "border bg-card hover:bg-secondary"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="relative md:w-72">
          <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search news"
            className={`${inputCls} pl-10`}
          />
        </div>
      </div>
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {list.map((n) => (
          <Card key={n.id} className="transition hover:shadow-soft">
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
              {n.cat}
            </span>
            <h2 className="mt-3 text-xl leading-snug">{n.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{n.excerpt}</p>
            <p className="mt-4 text-xs text-muted-foreground">{n.date}</p>
          </Card>
        ))}
      </div>
      {list.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">No news matches your search.</p>
      )}
    </PageShell>
  );
}
