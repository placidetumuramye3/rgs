import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageShell, seo } from "@/components/site/Site";
import hero from "@/assets/campus-hero.jpg";
import lab from "@/assets/ict-lab.jpg";
import science from "@/assets/science-lab.jpg";
import sports from "@/assets/sports.jpg";

export const Route = createFileRoute("/gallery")({
  head: () => seo("Gallery", "Photos of campus life and learning at Ruhuha Green Star School."),
  component: Gallery,
});

const photos = [
  { src: hero, cap: "Our campus at sunset" },
  { src: lab, cap: "ICT & electronics lab" },
  { src: science, cap: "Chemistry practical" },
  { src: sports, cap: "Football on the school field" },
];

function Gallery() {
  const [i, setI] = useState(0);
  const go = (n: number) => setI((p) => (p + n + photos.length) % photos.length);
  return (
    <PageShell eyebrow="Gallery" title="Life at Ruhuha Green Star">
      <div className="relative overflow-hidden rounded-3xl shadow-soft">
        <img
          src={photos[i]!.src}
          alt={photos[i]!.cap}
          className="aspect-[16/9] w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-scrim p-5 text-on-image">
          <span className="font-semibold">{photos[i]!.cap}</span>
          <div className="flex gap-2">
            <button
              aria-label="Previous photo"
              onClick={() => go(-1)}
              className="rounded-full glass p-2"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              aria-label="Next photo"
              onClick={() => go(1)}
              className="rounded-full glass p-2"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-3">
        {photos.map((p, n) => (
          <button
            key={p.cap}
            onClick={() => setI(n)}
            className={`overflow-hidden rounded-xl ring-2 transition ${n === i ? "ring-accent" : "ring-transparent opacity-70 hover:opacity-100"}`}
          >
            <img
              src={p.src}
              alt={p.cap}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover"
            />
          </button>
        ))}
      </div>
    </PageShell>
  );
}
