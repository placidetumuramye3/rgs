import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Menu,
  X,
  MapPin,
  ArrowUpRight,
} from "lucide-react";
import campusImage from "@/assets/campus-hero.jpg";
import ictImage from "@/assets/ict-lab.jpg";
import scienceImage from "@/assets/science-lab.jpg";
import sportsImage from "@/assets/sports.jpg";
import { LanguageSelector, Localized } from "@/lib/i18n";

export type HeroSlide = { src: string; alt: string };

/* Scroll-reveal: adds .is-visible once the element enters the viewport. */
export function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el?.classList.add("is-visible");
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("is-visible");
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`reveal ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

const campusSlide = { src: campusImage, alt: "Students arriving at the school campus" };
const ictSlide = { src: ictImage, alt: "Students learning with computers in the ICT lab" };
const scienceSlide = { src: scienceImage, alt: "Students conducting a science experiment" };
const sportsSlide = { src: sportsImage, alt: "Students playing football on the school field" };

export const homeHeroSlides: HeroSlide[] = [campusSlide, scienceSlide, sportsSlide];
export const portalHeroSlides: HeroSlide[] = [campusSlide, ictSlide, scienceSlide];

function pageHeroSlides(eyebrow: string): HeroSlide[] {
  const page = eyebrow.toLowerCase();
  if (page.includes("academic")) return [scienceSlide, ictSlide, campusSlide];
  if (page.includes("admission") || page.includes("requirement"))
    return [campusSlide, sportsSlide, scienceSlide];
  if (page.includes("department") || page.includes("program"))
    return [ictSlide, scienceSlide, campusSlide];
  if (page.includes("event") || page.includes("news") || page.includes("gallery"))
    return [sportsSlide, campusSlide, scienceSlide];
  if (page.includes("history") || page.includes("leadership") || page.includes("about"))
    return [campusSlide, ictSlide, sportsSlide];
  if (page.includes("contact")) return [campusSlide, sportsSlide, ictSlide];
  if (page.includes("mission") || page.includes("faq"))
    return [campusSlide, scienceSlide, sportsSlide];
  if (page.includes("download") || page.includes("legal"))
    return [campusSlide, ictSlide, scienceSlide];
  return homeHeroSlides;
}

export function HeroSlideshow({
  slides,
  label,
  className = "",
  children,
}: {
  slides: HeroSlide[];
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const showSlide = (index: number) => {
    setActiveIndex((index + slides.length) % slides.length);
  };

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      className={`relative isolate overflow-hidden ${className}`}
    >
      {slides.map((slide, index) => (
        <img
          key={slide.src}
          src={slide.src}
          alt={index === activeIndex ? slide.alt : ""}
          aria-hidden={index !== activeIndex}
          className={`absolute inset-0 z-0 h-full w-full object-cover transition-opacity duration-1000 motion-reduce:transition-none ${index === activeIndex ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute inset-0 z-[1] bg-scrim" aria-hidden="true" />
      {children}
      {slides.length > 1 && (
        <div
          className="absolute bottom-5 right-5 z-20 flex items-center gap-2"
          aria-label="Slideshow controls"
        >
          <button
            type="button"
            onClick={() => showSlide(activeIndex - 1)}
            aria-label="Previous image"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/35 bg-black/35 text-white backdrop-blur transition hover:bg-black/60"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1.5" role="group" aria-label="Choose an image">
            {slides.map((slide, index) => (
              <button
                key={slide.src}
                type="button"
                onClick={() => showSlide(index)}
                aria-label={`Show image ${index + 1}`}
                aria-current={index === activeIndex}
                className={`h-2.5 rounded-full border border-white/70 transition-all ${index === activeIndex ? "w-6 bg-white" : "w-2.5 bg-white/45 hover:bg-white/80"}`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => showSlide(activeIndex + 1)}
            aria-label="Next image"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/35 bg-black/35 text-white backdrop-blur transition hover:bg-black/60"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </section>
  );
}

export const navLinks = [
  { to: "/about", label: "About" },
  { to: "/academics", label: "Academics" },
  { to: "/admissions", label: "Admissions" },
  { to: "/results", label: "Student Results" },
  { to: "/news", label: "News" },
  { to: "/events", label: "Events" },
  { to: "/gallery", label: "Gallery" },
  { to: "/contact", label: "Contact" },
] as const;

export function seo(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — Ruhuha Green Star School` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — Ruhuha Green Star School` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}

export function Logo({ onImage = false }: { onImage?: boolean }) {
  return (
    <Link
      to="/"
      className={`home-brand${onImage ? " text-on-image" : ""}`}
      aria-label="Ruhuha Green Star School home"
    >
      <span className="home-crest">
        <GraduationCap />
      </span>
      <span>
        <strong>RUHUHA</strong>
        <small>GREEN STAR SCHOOL</small>
      </span>
    </Link>
  );
}

export function SiteNav() {
  const [open, setOpen] = useState(false);
  return (
    <Localized>
      <>
        <div className="home-utility">
          <div className="home-container home-utility-inner">
            <span>
              <MapPin size={12} /> Ruhuha Village, Gatsibo, Rwanda
            </span>
            <span>
              <Link to="/news">News & updates</Link>
              <Link to="/downloads">Downloads</Link>
              <Link to="/auth">
                Parent & student portal <ArrowUpRight size={12} />
              </Link>
            </span>
          </div>
        </div>
        <header className="home-header">
          <nav
            className="home-nav home-container flex-wrap items-center justify-between"
            aria-label="Main navigation"
          >
            <Logo />
            <ul className="home-desktop-nav">
              {navLinks.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="opacity-80 transition hover:opacity-100"
                    activeProps={{ className: "site-nav-active" }}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              <LanguageSelector className="text-xs" />
              <Link to="/admissions" className="home-button home-button-gold nav-apply">
                Apply now <ArrowUpRight size={14} />
              </Link>
              <button
                type="button"
                className="home-menu-toggle"
                aria-label={open ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={open}
                aria-controls="mobile-navigation"
                onClick={() => setOpen(!open)}
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
            {open && (
              <ul id="mobile-navigation" className="home-mobile-nav">
                {navLinks.map(({ to, label }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      onClick={() => setOpen(false)}
                      activeProps={{ className: "site-nav-active" }}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/admissions"
                    className="home-button home-button-gold"
                    onClick={() => setOpen(false)}
                  >
                    Apply now <ArrowUpRight size={14} />
                  </Link>
                </li>
              </ul>
            )}
          </nav>
        </header>
      </>
    </Localized>
  );
}

const footerCols = [
  {
    h: "School",
    l: [
      ["/about", "About us"],
      ["/history", "History"],
      ["/mission", "Mission & vision"],
      ["/leadership", "Leadership"],
    ],
  },
  {
    h: "Learning",
    l: [
      ["/academics", "Academics"],
      ["/departments", "Departments"],
      ["/programs", "Trades & programs"],
      ["/downloads", "Downloads"],
    ],
  },
  {
    h: "Join us",
    l: [
      ["/admissions", "Admissions"],
      ["/requirements", "Requirements"],
      ["/faq", "FAQ"],
      ["/privacy", "Privacy policy"],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <Localized>
      <footer id="contact" className="home-footer">
        <div className="home-container site-footer-grid">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              A welcoming school helping children build strong foundations for learning and life.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Ruhuha Village, Kabarore Sector, Gatsibo District,
                Eastern Province
              </li>
            </ul>
            <Link to="/auth" className="home-text-link mt-5">
              Parent & student portal <ArrowUpRight size={14} />
            </Link>
          </div>
          {footerCols.map((c) => (
            <div key={c.h} className="home-footer-links">
              <h3>{c.h}</h3>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                {c.l.map(([to, label]) => (
                  <li key={to}>
                    <Link to={to} className="hover:text-foreground">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="home-container home-footer-bottom">
          <span>© {new Date().getFullYear()} Ruhuha Green Star School. All rights reserved.</span>
          <Link to="/privacy">Privacy policy</Link>
          <span>Knowledge. Character. Possibility.</span>
        </div>
      </footer>
    </Localized>
  );
}

export function PageShell({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className="school-site min-h-screen bg-background">
      <SiteNav />
      <HeroSlideshow
        slides={pageHeroSlides(eyebrow)}
        label={`${eyebrow} image slideshow`}
        className="site-page-hero"
      >
        <Localized>
          <header className="home-container site-page-heading">
            <p className="home-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            {intro && <p className="site-page-intro">{intro}</p>}
          </header>
        </Localized>
      </HeroSlideshow>
      <main id="main-content" className="home-container site-page-content">
        <Localized>{children}</Localized>
      </main>
      <SiteFooter />
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`site-card rounded-sm border bg-card p-6 transition-shadow hover:shadow-soft ${className}`}
    >
      {children}
    </div>
  );
}

export const inputCls =
  "w-full rounded-sm border bg-card px-4 py-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20";
export const btnCls = "home-button home-button-gold";
