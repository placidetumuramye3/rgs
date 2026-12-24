import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { MapPin, CheckCircle2 } from "lucide-react";
import { PageShell, seo, Card, inputCls, btnCls } from "@/components/site/Site";

export const Route = createFileRoute("/contact")({
  head: () =>
    seo("Contact us", "Contact Ruhuha Green Star School in Ruhuha Village, Gatsibo District."),
  component: Contact,
});

const info = [
  { i: MapPin, t: "Ruhuha Village, Kabarore Sector, Gatsibo District, Eastern Province, Rwanda" },
];

function Contact() {
  const [sent, setSent] = useState(false);
  return (
    <PageShell eyebrow="Contact" title="We'd love to hear from you">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-3">
          {info.map(({ i: I, t }) => (
            <Card key={t} className="flex items-center gap-4 p-5">
              <I className="h-5 w-5 text-accent" />
              {t}
            </Card>
          ))}
        </div>
        <Card className="p-8">
          {sent ? (
            <div className="py-10 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-accent" />
              <h2 className="mt-4 text-2xl">Message sent</h2>
              <p className="mt-2 text-muted-foreground">Thank you — we'll reply soon.</p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <input required placeholder="Your name" className={inputCls} />
                <input required type="email" placeholder="Email" className={inputCls} />
              </div>
              <input required placeholder="Subject" className={inputCls} />
              <textarea required rows={5} placeholder="Message" className={inputCls} />
              <button className={`${btnCls} w-full`}>Send message</button>
            </form>
          )}
        </Card>
      </div>
    </PageShell>
  );
}
