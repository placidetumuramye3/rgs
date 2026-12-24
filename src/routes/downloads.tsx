import { createFileRoute } from "@tanstack/react-router";
import { FileText, Download } from "lucide-react";
import { PageShell, seo, Card } from "@/components/site/Site";

export const Route = createFileRoute("/downloads")({
  head: () =>
    seo("Downloads", "Admission forms, school calendar, fee structure and other documents."),
  component: Downloads,
});

const docs = [
  ["Admission application form", "PDF · 240 KB"],
  ["2027 school calendar", "PDF · 180 KB"],
  ["Fee structure 2027", "PDF · 120 KB"],
  ["Boarding kit list", "PDF · 90 KB"],
  ["School rules & regulations", "PDF · 310 KB"],
  ["Medical form", "PDF · 75 KB"],
];

function Downloads() {
  return (
    <PageShell eyebrow="Downloads" title="Documents & forms">
      <Card className="divide-y p-0">
        {docs.map(([t, m]) => (
          <div key={t} className="flex items-center gap-4 p-5">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent-soft text-accent">
              <FileText className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <div className="font-semibold">{t}</div>
              <div className="text-xs text-muted-foreground">{m}</div>
            </div>
            <button
              className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm transition hover:bg-secondary"
              title="File coming soon"
            >
              <Download className="h-4 w-4" /> Download
            </button>
          </div>
        ))}
      </Card>
    </PageShell>
  );
}
