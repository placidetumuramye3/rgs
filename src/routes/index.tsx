import { createFileRoute, Link } from "@tanstack/react-router";

import {
  GraduationCap,
  ArrowRight,
  Cpu,
  FlaskConical,
  BookOpen,
  Wrench,
  Trophy,
  ShieldCheck,
  Users,
  CalendarDays,
  Quote,
  ArrowUpRight,
} from "lucide-react";
import campus from "@/assets/campus-hero.jpg";
import lab from "@/assets/ict-lab.jpg";
import science from "@/assets/science-lab.jpg";
import sports from "@/assets/sports.jpg";
import { HeroSlideshow, homeHeroSlides, Reveal, SiteNav, SiteFooter } from "@/components/site/Site";
import { Localized } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruhuha Green Star School — Learn, Grow, Belong" },
      {
        name: "description",
        content:
          "A school serving learners from baby class through Primary Six in Ruhuha Village, Gatsibo District.",
      },
      { property: "og:title", content: "Ruhuha Green Star School" },
      {
        property: "og:description",
        content: "Learning from baby class through Primary Six in Ruhuha Village, Rwanda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const facilities = [
  {
    title: "Digital classrooms",
    text: "Learn, create and connect in our modern ICT lab.",
    image: lab,
    icon: Cpu,
    to: "/academics",
  },
  {
    title: "Science laboratories",
    text: "Turn curiosity into discovery through hands-on learning.",
    image: science,
    icon: FlaskConical,
    to: "/academics",
  },
  {
    title: "Our campus",
    text: "A welcoming place to learn, grow and feel at home.",
    image: campus,
    icon: GraduationCap,
    to: "/about",
  },
  {
    title: "Sports & recreation",
    text: "Build confidence, teamwork and a healthy mind.",
    image: sports,
    icon: Trophy,
    to: "/programs",
  },
];
const stats = [
  { v: "Baby class", l: "Early learning" },
  { v: "Primary Six", l: "Primary education" },
  { v: "Ruhuha", l: "Village" },
  { v: "Gatsibo", l: "District" },
];
const programs = [
  {
    i: FlaskConical,
    t: "Early learning",
    d: "A caring start that builds curiosity, confidence and readiness for school.",
  },
  { i: Cpu, t: "Digital learning", d: "Age-appropriate technology skills for a changing world." },
  {
    i: Wrench,
    t: "Practical discovery",
    d: "Learning through projects, play and hands-on activities.",
  },
  {
    i: BookOpen,
    t: "Primary education",
    d: "Strong foundations in literacy, numeracy and wider learning.",
  },
];
const why = [
  {
    i: ShieldCheck,
    t: "A caring community",
    d: "A welcoming environment where each learner can grow.",
  },
  {
    i: Trophy,
    t: "Strong foundations",
    d: "Daily learning builds skills children can use with confidence.",
  },
  { i: Users, t: "Learning together", d: "Teachers and families support each learner's progress." },
];
const news = [
  { c: "Achievement", t: "Robotics team wins national innovation award", d: "Oct 28, 2026" },
  { c: "Announcement", t: "Term 1 admissions for 2027 now open", d: "Oct 15, 2026" },
  { c: "Campus", t: "New science laboratory officially opened", d: "Sep 30, 2026" },
];
const events = [
  { day: "18", mon: "Nov", t: "Parents' open day", p: "Main hall · 9:00" },
  { day: "02", mon: "Dec", t: "End of term ceremony", p: "Sports ground · 10:00" },
  { day: "12", mon: "Jan", t: "Term 1 begins", p: "All campuses" },
];

function Index() {
  return (
    <div className="school-home">
      <SiteNav />

      <Localized>
        <main id="main-content">
          <HeroSlideshow
            slides={homeHeroSlides}
            label="Life at Ruhuha Green Star School"
            className="home-hero"
          >
            <div className="home-container home-hero-content">
              <span className="home-eyebrow mb-5 w-fit rounded-full glass glass-ring px-3 py-1 text-xs uppercase tracking-widest">
                A place to learn. A place to belong.
              </span>
              <h1 id="home-heading" aria-label="Learn boldly. Grow with purpose.">
                <span className="home-typed-headline" aria-hidden="true">
                  <span className="home-typed-line home-typed-line-first">Learn boldly.</span>
                  <span className="home-typed-line home-typed-line-second">
                    Grow with <em>purpose.</em>
                  </span>
                </span>
              </h1>
              <p className="home-hero-description">
                A modern school where sciences, technology and trades meet strong values — preparing
                students for the world ahead.
              </p>
              <div className="animate-fade-up mt-8 flex flex-wrap gap-3" data-hero-actions="true">
                <a href="/admissions" className="home-button home-button-gold">
                  Apply for admission <ArrowRight className="h-4 w-4" />
                </a>
                <a href="#about" className="home-button home-button-outline">
                  Explore school
                </a>
              </div>
              <div className="home-hero-footnote">
                <span className="home-gold-line" /> Ruhuha Village · Gatsibo District · Rwanda
              </div>
            </div>
            <a className="home-hero-admission" href="/admissions">
              <span className="home-status-dot" /> Admission information <ArrowUpRight size={14} />
            </a>
          </HeroSlideshow>
          <div className="home-container home-feature-strip">
            {[
              { icon: BookOpen, title: "Learning beyond books", text: "Knowledge brought to life" },
              { icon: Users, title: "Personal attention", text: "Every student matters" },
              { icon: Cpu, title: "Future-ready skills", text: "Technology meets possibility" },
              {
                icon: ShieldCheck,
                title: "A safe place to grow",
                text: "Care, values and belonging",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div className="home-feature" key={title}>
                <Icon />
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>

          {/* School introduction */}
          <section id="about" className="home-container home-about home-section">
            <div className="home-about-photo">
              <img src={campus} alt="Ruhuha Green Star School campus" loading="lazy" />
              <div className="home-photo-note">
                <span>Baby–P6</span>
                <div>
                  Learning at every stage.
                  <br />
                  <strong>A bright start for every child.</strong>
                </div>
              </div>
            </div>
            <div className="home-about-copy">
              <p className="home-kicker">WELCOME TO RUHUHA GREEN STAR</p>
              <h2>
                A welcoming place
                <br />
                to learn and grow
              </h2>
              <p>
                Ruhuha Green Star School serves children from baby class through Primary Six. We
                help learners build strong foundations through supportive teaching, curiosity and a
                caring school community.
              </p>
              <section className="home-stats-section">
                <Reveal>
                  <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border shadow-soft md:grid-cols-4">
                    {stats.map((s, i) => (
                      <div
                        key={s.l}
                        className="bg-card p-6 text-center transition hover:-translate-y-0.5 hover:shadow-soft"
                        style={{ animationDelay: `${i * 90}ms` }}
                      >
                        <div className="animate-soft-float font-display text-3xl md:text-4xl">
                          {s.v}
                        </div>
                        <div className="mt-1 text-sm text-muted-foreground">{s.l}</div>
                      </div>
                    ))}
                  </div>
                </Reveal>
              </section>

              <Link to="/about" className="home-button home-button-green">
                More about our school <ArrowRight size={15} />
              </Link>
            </div>
          </section>
          {/* About */}
          <section className="home-container home-why-section">
            <div>
              <div className="mt-8 grid gap-4">
                {why.map(({ i: I, t, d }) => (
                  <div key={t} className="flex gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <I className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="font-semibold">{t}</div>
                      <div className="text-sm text-muted-foreground">{d}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Programs */}
          <section id="academics" className="home-program-section home-container home-section">
            <div className="home-program-content">
              <p className="home-kicker">A STRONG FOUNDATION. A BRIGHTER FUTURE.</p>
              <h2 className="mt-3 text-4xl">Explore. Learn. Excel.</h2>
              <div className="home-program-grid">
                {programs.map(({ i: I, t, d }, i) => (
                  <Reveal key={t} delay={i * 90}>
                    <a href="/programs" className="home-program-card">
                      <I className="h-7 w-7 text-accent" />
                      <h3 className="mt-5 text-xl">{t}</h3>
                      <p className="mt-2 text-sm text-muted-foreground">{d}</p>
                      <ArrowUpRight size={16} />
                    </a>
                  </Reveal>
                ))}
              </div>
            </div>
            <aside className="home-future">
              <img src={science} alt="Students discovering science together" loading="lazy" />
              <div>
                <span>Curiosity today.</span>
                <h3>Limitless tomorrow.</h3>
                <p>Small classes. Big possibilities.</p>
              </div>
            </aside>
          </section>

          <section className="home-facilities-wrap">
            <div className="home-container home-section">
              <div className="home-section-heading">
                <div>
                  <p className="home-kicker">SPACES THAT INSPIRE</p>
                  <h2>A campus made for discovery</h2>
                </div>
                <Link to="/gallery" className="home-text-link">
                  Explore our campus <ArrowUpRight size={16} />
                </Link>
              </div>
              <div className="home-facility-grid">
                {facilities.map(({ title, text, image, icon: Icon, to }) => (
                  <a href={to} className="home-facility-card" key={title}>
                    <div className="home-facility-image">
                      <img src={image} alt={title} loading="lazy" />
                    </div>
                    <div className="home-facility-copy">
                      <span className="home-round-icon">
                        <Icon size={20} />
                      </span>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </section>
          <section className="home-container home-section home-moments">
            <div className="home-section-heading">
              <div>
                <p className="home-kicker">BEYOND THE CLASSROOM</p>
                <h2>Learning beyond classrooms</h2>
              </div>
              <Link to="/gallery" className="home-text-link">
                View gallery <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="home-moment-grid">
              {[
                { image: sports, title: "Team spirit", label: "SPORTS & WELLBEING" },
                { image: lab, title: "Ideas come to life", label: "TECHNOLOGY & INNOVATION" },
                { image: science, title: "Made for discovery", label: "HANDS-ON LEARNING" },
              ].map(({ image, title, label }) => (
                <a href="/gallery" className="home-moment" key={title}>
                  <img src={image} alt={title} loading="lazy" />
                  <div>
                    <span>{label}</span>
                    <h3>{title}</h3>
                  </div>
                  <ArrowUpRight size={20} />
                </a>
              ))}
            </div>
          </section>
          {/* News + Events */}
          <section
            id="news"
            className="home-updates home-container home-section grid gap-12 lg:grid-cols-[1.6fr_1fr]"
          >
            <div>
              <h2 className="text-4xl">Latest news</h2>
              <div className="mt-8 divide-y rounded-2xl border bg-card">
                {news.map((n) => (
                  <a
                    key={n.t}
                    href="/news"
                    className="flex items-center justify-between gap-4 p-6 transition hover:bg-secondary"
                  >
                    <div>
                      <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
                        {n.c}
                      </span>
                      <div className="mt-2 font-semibold">{n.t}</div>
                      <div className="text-sm text-muted-foreground">{n.d}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </a>
                ))}
              </div>
            </div>
            <div id="events">
              <h2 className="text-4xl">Upcoming</h2>
              <div className="mt-8 space-y-3">
                {events.map((e) => (
                  <div key={e.t} className="flex items-center gap-4 rounded-2xl border bg-card p-4">
                    <div className="w-14 rounded-xl bg-primary py-2 text-center text-primary-foreground">
                      <div className="text-lg font-bold leading-none">{e.day}</div>
                      <div className="text-xs uppercase opacity-70">{e.mon}</div>
                    </div>
                    <div>
                      <div className="font-semibold">{e.t}</div>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {e.p}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Testimonial */}
          <section className="home-testimonial home-container text-center">
            <Quote className="mx-auto h-8 w-8 text-accent" />
            <p className="mt-6 font-display text-2xl leading-snug md:text-3xl">
              "At Ruhuha Green Star, every child deserves a strong foundation, a caring community
              and the chance to discover what they can do."
            </p>
            <p className="mt-4 text-sm text-muted-foreground">Our promise to every learner</p>
          </section>

          {/* Admissions CTA */}
          <section id="admissions" className="home-admissions">
            <Reveal>
              <div className="glass-deep overflow-hidden rounded-3xl bg-primary px-8 py-14 text-primary-foreground md:px-14">
                <h2 className="max-w-xl text-4xl">Join the Ruhuha Green Star community</h2>
                <p className="mt-4 max-w-lg opacity-75">
                  Learn about admission from baby class through Primary Six and contact the school
                  to discuss the next steps.
                </p>
                <a
                  href="/admissions"
                  className="mt-8 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-accent-foreground transition hover:opacity-90"
                >
                  Start application <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </Reveal>
          </section>
        </main>
      </Localized>
      {/* Footer */}
      <SiteFooter />
    </div>
  );
}
