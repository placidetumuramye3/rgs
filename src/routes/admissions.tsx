import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { PageShell, seo, Card, inputCls, btnCls } from "@/components/site/Site";

export const Route = createFileRoute("/admissions")({
  head: () =>
    seo("Admissions", "Admission information for Ruhuha Green Star School in Gatsibo District."),
  component: Admissions,
});

const steps = [
  ["Send an inquiry", "Fill in the form below or visit the school office."],
  ["Submit documents", "Bring the required documents listed on the requirements page."],
  [
    "School conversation",
    "Talk with the school about your child’s learning needs and the right class.",
  ],
  ["Confirm next steps", "The school team will explain the documents and registration process."],
];

function Admissions() {
  const [sent, setSent] = useState(false);
  return (
    <PageShell
      eyebrow="Admissions"
      title="Join the Ruhuha Green Star community"
      intro="Contact the school to learn about admission for baby class through Primary Six."
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <ol className="space-y-4">
            {steps.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-sm text-muted-foreground">{d}</div>
                </div>
              </li>
            ))}
          </ol>
          <Link to="/requirements" className="mt-8 inline-block text-sm font-semibold text-accent">
            See admission requirements →
          </Link>
        </div>
        <Card className="p-8">
          {sent ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-accent" />
              <h2 className="mt-4 text-2xl">Inquiry received</h2>
              <p className="mt-2 text-muted-foreground">
                Our admissions office will contact you within two working days.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-4"
            >
              <h2 className="text-2xl">Admission inquiry</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <input required placeholder="Student full name" className={inputCls} />
                <input required placeholder="Parent / guardian name" className={inputCls} />
                <input required type="email" placeholder="Email" className={inputCls} />
                <input required type="tel" placeholder="Phone" className={inputCls} />
                <select required className={inputCls} defaultValue="">
                  <option value="" disabled>
                    Class applying for
                  </option>
                  <option>Baby class</option>
                  <option>Primary One</option>
                  <option>Primary Two</option>
                  <option>Primary Three</option>
                  <option>Primary Four</option>
                  <option>Primary Five</option>
                  <option>Primary Six</option>
                </select>
              </div>
              <textarea
                rows={4}
                placeholder="Preferred program or questions"
                className={inputCls}
              />
              <button className={`${btnCls} w-full`}>Send inquiry</button>
            </form>
          )}
        </Card>
      </div>
    </PageShell>
  );
}
