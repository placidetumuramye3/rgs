import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";
import { eventItems } from "@/lib/school-data";

export const Route = createFileRoute("/events")({
  head: () =>
    seo(
      "Events & calendar",
      "School events and calendar information from Ruhuha Green Star School.",
    ),
  component: Events,
});

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function Events() {
  const [ym, setYm] = useState({ y: 2026, m: 10 });
  const first = new Date(ym.y, ym.m, 1).getDay();
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const key = (d: number) =>
    `${ym.y}-${String(ym.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const evDays = new Set(eventItems.map((e) => e.date));
  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <PageShell eyebrow="Events" title="Events & calendar">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <div className="flex items-center justify-between">
            <button
              aria-label="Previous month"
              onClick={() => shift(-1)}
              className="rounded-lg p-2 hover:bg-secondary"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="font-semibold">
              {MONTHS[ym.m]} {ym.y}
            </div>
            <button
              aria-label="Next month"
              onClick={() => shift(1)}
              className="rounded-lg p-2 hover:bg-secondary"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i} className="py-2">
                {d}
              </div>
            ))}
            {Array.from({ length: first }).map((_, i) => (
              <div key={`e${i}`} />
            ))}
            {Array.from({ length: days }).map((_, i) => {
              const has = evDays.has(key(i + 1));
              return (
                <div
                  key={i}
                  className={`grid aspect-square place-items-center rounded-lg text-sm ${has ? "bg-accent font-semibold text-accent-foreground" : "text-foreground"}`}
                >
                  {i + 1}
                </div>
              );
            })}
          </div>
        </Card>
        <div className="space-y-3">
          {eventItems.map((e) => {
            const d = new Date(e.date + "T00:00:00");
            return (
              <Card key={e.title} className="flex items-center gap-4 p-4">
                <div className="w-14 rounded-xl bg-primary py-2 text-center text-primary-foreground">
                  <div className="text-lg font-bold leading-none">{d.getDate()}</div>
                  <div className="text-xs uppercase opacity-70">
                    {MONTHS[d.getMonth()]!.slice(0, 3)}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="font-semibold">{e.title}</div>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    {e.place}
                  </div>
                </div>
                <span className="hidden rounded-full bg-accent-soft px-2.5 py-0.5 text-xs text-accent sm:block">
                  {e.type}
                </span>
              </Card>
            );
          })}
        </div>
      </div>
    </PageShell>
  );
}
