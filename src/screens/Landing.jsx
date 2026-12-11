import React, { useEffect, useRef, useState } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, BarChart3, BookOpen, Brain, CalendarCheck, ChevronLeft, ChevronRight,
  ClipboardCheck, Dumbbell, FileDown, HeartHandshake, HeartPulse, LogIn, Menu, Pause, Play, ShieldCheck,
  Smartphone, Sparkles, Stethoscope, Target, Users, X,
} from "lucide-react";

/* ============================================================================
   Marketing landing page. Shown to anyone who isn't signed in; "Log in" opens
   the existing sign-in screen (Auth.jsx) at #login.

   VIDEO CLIPS: drop short (2–3 second) muted .mp4 files into public/media/ using
   the file names below and they play automatically in a loop. Until a file is
   there, an animated placeholder shows in its slot. Change a path here to use
   a different file name or a full URL.
   ========================================================================== */
const CLIPS = {
  hero: "media/hero.mp4",
  assess: "media/assess.mp4",
  plan: "media/plan.mp4",
  move: "media/move.mp4",
  track: "media/track.mp4",
  library: "media/library.mp4",
  planner: "media/planner.mp4",
  progress: "media/progress.mp4",
  phone: "media/phone.mp4",
};

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "";
const WEB_URL = (import.meta.env.VITE_PUBLIC_WEB_URL || "").replace(/\/$/, "");
const ORG_NAME = import.meta.env.VITE_ORG_NAME || "Ashiken";

const NAV_LINKS = [
  { href: "#why", label: "Why Ashiken" },
  { href: "#pathway", label: "Care pathway" },
  { href: "#tools", label: "Tools" },
  { href: "#coaches", label: "For Care Coaches" },
];

/* ---------- small building blocks ---------- */

// Fades/slides children in the first time they scroll into view.
export function Reveal({ children, className = "", delay = 0, as: Tag = "div" }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setShown(true); io.disconnect(); }
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} style={{ transitionDelay: `${delay}ms` }} className={"lp-reveal " + (shown ? "lp-in " : "") + className}>
      {children}
    </Tag>
  );
}

// True once the element has been scrolled into view (used to start count-ups).
function useInView(threshold = 0.3) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen];
}

function useCountUp(target, run, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setV(target); return; }
    let raf; const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return v;
}

export function Kicker({ children, className = "" }) {
  return <div className={"text-xs font-bold tracking-[0.18em] uppercase text-accent-deep " + className}>{children}</div>;
}

// A looping, muted video clip, or an animated placeholder until the file exists.
function VideoSlot({ src, label, className = "", tone = "brand" }) {
  const [failed, setFailed] = useState(!src);
  const bg = tone === "accent"
    ? "from-accent-soft via-white to-accent-soft"
    : "from-brand-soft via-white to-brand-tint";
  return (
    <div className={"relative overflow-hidden bg-gradient-to-br " + bg + " " + className}>
      {!failed && (
        <video className="absolute inset-0 w-full h-full object-cover" src={src} autoPlay muted loop playsInline
          preload="metadata" aria-label={label} onError={() => setFailed(true)} />
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
          <div className="lp-shimmer absolute inset-0" aria-hidden="true" />
          <div className="relative w-14 h-14 rounded-full bg-white/90 shadow-lg flex items-center justify-center lp-pulse">
            <Play size={22} className={tone === "accent" ? "text-accent-deep" : "text-brand"} fill="currentColor" aria-hidden="true" />
          </div>
          <div className="relative mt-3 text-xs font-semibold text-neutral-600">{label}</div>
          <div className="relative text-[11px] text-neutral-400">2–3 sec video clip</div>
        </div>
      )}
    </div>
  );
}

// Animated score ring, styled after the schematic's health dashboard.
function ScoreRing({ value, label, status, run, size = 112, delay = 0 }) {
  const n = useCountUp(value, run);
  const colours = { good: "#178A00", mid: "#F8A424", low: "#D92D20", brand: "#0E7C89" };
  const words = { good: "All is well", mid: "Getting there", low: "Needs improvement", brand: "Overall" };
  const r = 44, c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#EDEDED" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={colours[status]} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={run ? c * (1 - value / 100) : c}
          style={{ transition: `stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1) ${delay}ms` }} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-neutral-900 tabular-nums" aria-label={`${label}: ${value}`}>{n}</div>
      </div>
      <div className="mt-2 text-sm font-semibold text-neutral-800">{label}</div>
      <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: colours[status] }}>{words[status]}</div>
    </div>
  );
}

export function Blob({ className, style }) {
  return <div aria-hidden="true" style={style} className={"absolute rounded-full pointer-events-none " + className} />;
}

/* ---------- loading intro ---------- */

function Intro({ onDone }) {
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const t1 = setTimeout(() => setLeaving(true), reduce ? 50 : 1300);
    const t2 = setTimeout(() => doneRef.current(), reduce ? 100 : 1900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  return (
    <div className={"fixed inset-0 z-[100] bg-white flex items-center justify-center transition-opacity duration-500 " + (leaving ? "opacity-0" : "opacity-100")}>
      <div className="relative flex flex-col items-center">
        <div className="relative w-28 h-28">
          <span className="lp-orbit absolute inset-0 rounded-full border-[3px] border-brand-soft border-t-brand-logo" />
          <span className="lp-orbit-rev absolute inset-3 rounded-full border-[3px] border-accent-soft border-b-accent" />
          <img src="brand/ashiken-mark.png" alt="" className="absolute inset-0 m-auto w-12 h-12 object-contain lp-pulse" />
        </div>
        <div className="mt-5 font-display text-2xl font-bold">
          <span className="text-brand">Ashiken</span> <span className="text-accent-deep">Care</span>
        </div>
        <div className="mt-1 text-xs tracking-[0.25em] uppercase text-neutral-400">Blessing of good health</div>
      </div>
    </div>
  );
}

/* ---------- page sections ---------- */

function Header({ onLogin }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={"sticky top-0 z-50 safe-top transition-all duration-300 " + (scrolled ? "bg-white/85 backdrop-blur-md shadow-[0_1px_0_rgba(0,0,0,0.06)]" : "bg-white")}>
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center gap-6">
        <a href="#top" className="flex items-center gap-2 shrink-0" aria-label="Ashiken Care home">
          <img src="brand/ashiken-mark.png" alt="" className="w-9 h-9 object-contain" />
          <span className="font-display text-lg sm:text-xl font-bold leading-none whitespace-nowrap">
            <span className="text-brand">Ashi</span><span className="text-accent-deep">ken</span> <span className="text-neutral-800">Care</span>
          </span>
        </a>
        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-neutral-700" aria-label="Page sections">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="lp-navlink px-3 py-2 rounded-full hover:text-brand">{l.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={onLogin}
            className="lp-shine relative overflow-hidden inline-flex items-center gap-2 whitespace-nowrap min-h-11 px-4 sm:px-5 rounded-full bg-brand text-white text-sm font-semibold shadow-md shadow-brand/20 hover:bg-[#0B6570] transition-colors">
            <LogIn size={16} aria-hidden="true" /> Log in
          </button>
          <button className="md:hidden w-11 h-11 rounded-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100"
            onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <div className="h-[3px] bg-gradient-to-r from-brand-logo via-brand-logo to-accent" />
      {open && (
        <nav className="md:hidden bg-white border-b border-neutral-100 px-5 py-3 flex flex-col" aria-label="Page sections">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="py-3 text-base font-medium text-neutral-800 border-b border-neutral-100 last:border-0">{l.label}</a>
          ))}
        </nav>
      )}
    </header>
  );
}

const HERO_SLIDES = [
  { key: "assess", tag: "Assess", title: "Start with a full picture of health", body: "Physical, functional, clinical and mental well-being, checked together.", icon: Stethoscope, tone: "brand" },
  { key: "plan", tag: "Plan", title: "A plan shaped around one person", body: "Goals, level and comfort decide every exercise on the list.", icon: Target, tone: "accent" },
  { key: "move", tag: "Move", title: "Safe, guided movement at home", body: "Clear steps and short demos for every exercise.", icon: Dumbbell, tone: "brand" },
  { key: "track", tag: "Track", title: "See progress month by month", body: "Every session logged, every change easy to spot.", icon: Activity, tone: "accent" },
];

function HeroCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % HERO_SLIDES.length), 4500);
    return () => clearInterval(t);
  }, [paused]);
  const s = HERO_SLIDES[i];
  const Icon = s.icon;
  return (
    <div className="relative">
      <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-brand-soft to-accent-soft opacity-80 rotate-2" aria-hidden="true" />
      <div className="relative rounded-[2rem] bg-white shadow-2xl shadow-brand/10 ring-1 ring-black/5 overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 text-[11px] font-bold tracking-[0.16em] uppercase">
          <span className="text-brand">The Ashiken way</span>
          <span className="text-neutral-400">{String(i + 1).padStart(2, "0")} / {String(HERO_SLIDES.length).padStart(2, "0")}</span>
        </div>
        <div key={s.key} className="lp-slide">
          <VideoSlot src={CLIPS[s.key]} label={`${s.tag} clip`} tone={s.tone} className="aspect-[16/10] mx-4 rounded-2xl" />
          <div className="px-5 pt-4 pb-5 flex gap-3">
            <div className={"shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center " + (s.tone === "accent" ? "bg-accent-soft text-accent-deep" : "bg-brand-soft text-brand")}>
              <Icon size={20} aria-hidden="true" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-accent-deep">{s.tag}</div>
              <div className="text-lg font-semibold text-neutral-900 leading-snug">{s.title}</div>
              <div className="text-sm text-neutral-500">{s.body}</div>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3 pb-5">
          <button className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center hover:border-brand hover:text-brand"
            onClick={() => setI((i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)} aria-label="Previous"><ChevronLeft size={16} /></button>
          {HERO_SLIDES.map((x, k) => (
            <button key={x.key} onClick={() => setI(k)} aria-label={`Show ${x.tag}`}
              className={"h-2 rounded-full transition-all duration-300 " + (k === i ? "w-7 bg-brand" : "w-2 bg-neutral-300 hover:bg-neutral-400")} />
          ))}
          <button className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center hover:border-brand hover:text-brand"
            onClick={() => setI((i + 1) % HERO_SLIDES.length)} aria-label="Next"><ChevronRight size={16} /></button>
          <button className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center hover:border-brand hover:text-brand"
            onClick={() => setPaused(!paused)} aria-label={paused ? "Play slideshow" : "Pause slideshow"}>
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}

function Hero({ onLogin }) {
  return (
    <section id="top" className="relative overflow-hidden">
      <Blob className="lp-float w-72 h-72 bg-brand-logo/15 -top-24 -left-24" />
      <Blob className="lp-float-slow w-96 h-96 bg-accent/15 -bottom-40 -right-32" />
      <div className="relative max-w-6xl mx-auto px-5 pt-12 pb-16 md:pt-20 md:pb-24 grid md:grid-cols-[1.05fr_1fr] gap-12 items-center">
        <div>
          <Reveal>
            <div className="inline-flex items-center gap-2 rounded-full bg-accent-soft text-accent-ink px-3 py-1 text-xs font-bold tracking-wide">
              <Sparkles size={14} aria-hidden="true" /> Proactive care for seniors
            </div>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mt-5 font-display font-bold text-5xl sm:text-6xl leading-[1.02] text-neutral-900">
              Stronger days.<br />
              <span className="lp-gradient-text">Independent years.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-lg font-semibold text-neutral-800">Personal exercise plans for older adults, guided by people who care.</p>
            <p className="mt-3 text-base text-neutral-500 leading-relaxed max-w-xl">
              Ashiken Care turns a health assessment into a safe, day-by-day movement plan.
              Seniors follow along at home, Care Coaches keep watch, and families can see the progress.
            </p>
          </Reveal>
          <Reveal delay={240} className="mt-8 flex flex-wrap gap-3">
            <button onClick={onLogin}
              className="lp-shine relative overflow-hidden inline-flex items-center gap-2 min-h-12 px-6 rounded-full bg-brand text-white font-semibold shadow-lg shadow-brand/25 hover:bg-[#0B6570] transition-colors">
              Get started free <ArrowRight size={18} aria-hidden="true" />
            </button>
            <a href="#pathway" className="inline-flex items-center gap-2 min-h-12 px-6 rounded-full border-2 border-brand/25 text-brand font-semibold hover:border-brand hover:bg-brand-tint transition-colors">
              See how it works
            </a>
          </Reveal>
          <Reveal delay={320}>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-500">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={16} className="text-brand" aria-hidden="true" /> Senior-safe exercises</span>
              <span className="inline-flex items-center gap-1.5"><Smartphone size={16} className="text-brand" aria-hidden="true" /> Web and Android</span>
              <span className="inline-flex items-center gap-1.5"><HeartHandshake size={16} className="text-brand" aria-hidden="true" /> Coach supported</span>
            </div>
          </Reveal>
        </div>
        <Reveal delay={200}><HeroCarousel /></Reveal>
      </div>
    </section>
  );
}

function AudienceStrip() {
  const who = ["Seniors staying active", "Families who care", "Care Coaches", "Elderly-care programmes"];
  return (
    <section className="border-y border-neutral-100 bg-white">
      <div className="max-w-6xl mx-auto px-5 py-8 text-center">
        <Reveal>
          <div className="font-display text-xl font-bold text-neutral-900">For the years ahead, and the people who share them.</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {who.map((w) => (
              <span key={w} className="px-4 py-1.5 rounded-full bg-panel text-sm text-neutral-700">{w}</span>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const EXERCISES = [
  ["standing-squat", "Standing Squat"], ["calf-raise", "Calf Raise"], ["hip-extension", "Hip Extension"],
  ["leg-curl", "Leg Curl"], ["single-leg-lunge", "Single Leg Lunge"], ["shifting-side-to-side", "Side to Side"],
  ["baby-cobra", "Baby Cobra"], ["bridge-walkout", "Bridge Walkout"], ["bicep-curls-hammer-curls", "Hammer Curls"],
  ["back-extension-superman", "Superman"],
];

function ExerciseMarquee() {
  const row = [...EXERCISES, ...EXERCISES];
  return (
    <div className="relative overflow-hidden py-2 lp-mask-x" aria-hidden="true">
      <div className="lp-marquee flex gap-4 w-max">
        {row.map(([slug, name], k) => (
          <div key={k} className="w-44 shrink-0 rounded-2xl bg-white ring-1 ring-black/5 shadow-sm overflow-hidden">
            <img src={`illustrations/${slug}.svg`} alt="" loading="lazy" className="w-full h-24 object-contain bg-white"
              onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} />
            <div className="px-3 py-2 text-xs font-semibold text-neutral-700 truncate">{name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Why() {
  return (
    <section id="why" className="relative max-w-6xl mx-auto px-5 py-20 grid md:grid-cols-2 gap-10 items-start scroll-mt-20">
      <div>
        <Reveal><Kicker>Less guesswork. More good days.</Kicker></Reveal>
        <Reveal delay={80}>
          <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
            Staying active after sixty<br /><span className="text-brand">shouldn't feel risky.</span>
          </h2>
        </Reveal>
        <Reveal delay={160}>
          <p className="mt-5 text-lg font-semibold text-neutral-800">The right movement keeps people independent. The wrong movement keeps them away.</p>
          <p className="mt-3 text-neutral-500 leading-relaxed">
            Generic workout videos don't know about a stiff knee, a blood-sugar target or a fear of falling.
            Ashiken Care starts from the person: their health, their level, and the life they still want to live,
            then builds movement that fits.
          </p>
        </Reveal>
      </div>
      <Reveal delay={120}>
        <div className="relative rounded-[2rem] bg-brand-tint ring-1 ring-brand/10 p-7 overflow-hidden">
          <Blob className="w-40 h-40 bg-accent/20 -top-16 -right-16" />
          <div className="relative">
            <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-brand">World-class standards, close to home</div>
            <div className="mt-3 font-display text-2xl font-bold text-neutral-900 leading-snug">Proven elderly-care practice from Japan, built for families in India.</div>
            <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
              Ashiken partners with Shinkoukai Corp, a leader in elderly care services in Japan, and brings their
              methods into a subscription programme designed to lift seniors' quality of life.
            </p>
            <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
              Every family gets a dedicated Care Associate who looks after their senior's ongoing health and independence.
            </p>
            <a href="#pathway" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand hover:gap-2 transition-all">
              Walk through the care pathway <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

const PATHWAY = [
  { n: "01", icon: Stethoscope, title: "Comprehensive health assessment", body: "A scientifically validated check across four areas of health, so the plan starts from facts, not guesses.", points: ["Physical health", "Functional health", "Clinical health", "Mental health"], clip: "assess" },
  { n: "02", icon: Target, title: "Individual action plan", body: "A goal sheet that links health targets to the things that matter most, then the activity and diet plan to reach them.", points: ["Immediate health targets", "Personal activity plan", "Personal diet plan"], clip: "plan" },
  { n: "03", icon: CalendarCheck, title: "Regular monitoring and support", body: "A Care Co-ordinator reviews progress every month, and arranges medical referral through trusted partners when it's needed.", points: ["Monthly progress reviews", "Referral when needed"], clip: "track" },
  { n: "04", icon: Users, title: "Communities and support groups", body: "Seniors with similar goals are grouped for shared programmes and activities with local partners.", points: ["Group programmes", "Local activity partners"], clip: "move" },
];

function Pathway() {
  const [active, setActive] = useState(0);
  const step = PATHWAY[active];
  return (
    <section id="pathway" className="relative bg-brand-tint scroll-mt-20 overflow-hidden">
      <Blob className="lp-float-slow w-[28rem] h-[28rem] bg-brand-logo/10 -top-40 -right-40" />
      <div className="relative max-w-6xl mx-auto px-5 py-20">
        <div className="grid md:grid-cols-2 gap-6 items-end">
          <div>
            <Reveal><Kicker>The Ashiken care pathway</Kicker></Reveal>
            <Reveal delay={80}>
              <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
                Four steps.<br /><span className="text-brand">One healthier routine.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={160}>
            <p className="text-neutral-600 leading-relaxed md:max-w-md md:ml-auto">
              From the first assessment to a monthly check-in, each step builds on the one before, and the app keeps it all in one place.
            </p>
          </Reveal>
        </div>

        <div className="mt-12 grid lg:grid-cols-[1fr_1.1fr] gap-8 items-start">
          <ol className="relative space-y-3">
            <span className="absolute left-[27px] top-6 bottom-6 w-[2px] bg-gradient-to-b from-brand-logo via-brand-logo/40 to-accent" aria-hidden="true" />
            {PATHWAY.map((p, k) => {
              const Icon = p.icon; const on = k === active;
              return (
                <Reveal as="li" key={p.n} delay={k * 90}>
                  <button onClick={() => setActive(k)} aria-pressed={on}
                    className={"relative w-full text-left flex gap-4 rounded-3xl p-4 transition-all duration-300 " + (on ? "bg-white shadow-xl shadow-brand/10 ring-1 ring-brand/10" : "hover:bg-white/60")}>
                    <span className={"relative z-10 shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center transition-colors " + (on ? "bg-brand text-white" : "bg-white text-brand ring-1 ring-brand/15")}>
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold tracking-widest text-accent-deep">{p.n}</span>
                      <span className="block text-lg font-semibold text-neutral-900 leading-snug">{p.title}</span>
                      <span className={"block text-sm text-neutral-500 leading-relaxed overflow-hidden transition-all duration-500 " + (on ? "max-h-40 mt-1 opacity-100" : "max-h-0 opacity-0")}>{p.body}</span>
                    </span>
                  </button>
                </Reveal>
              );
            })}
          </ol>
          <Reveal delay={150}>
            <div className="rounded-[2rem] bg-white shadow-2xl shadow-brand/10 ring-1 ring-black/5 overflow-hidden">
              <div key={step.n} className="lp-slide">
                <VideoSlot src={CLIPS[step.clip]} label={`Step ${step.n} clip`} tone={active % 2 ? "accent" : "brand"} className="aspect-video" />
                <div className="p-6">
                  <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-brand">Step {step.n}</div>
                  <div className="mt-1 font-display text-2xl font-bold text-neutral-900">{step.title}</div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {step.points.map((pt) => (
                      <span key={pt} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-soft text-brand text-sm font-medium">
                        <ClipboardCheck size={14} aria-hidden="true" /> {pt}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Dashboard() {
  const [ref, seen] = useInView(0.35);
  const overall = useCountUp(75, seen);
  return (
    <section className="relative max-w-6xl mx-auto px-5 py-20">
      <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-10 items-center">
        <div>
          <Reveal><Kicker>Your health dashboard</Kicker></Reveal>
          <Reveal delay={80}>
            <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
              One score.<br /><span className="text-brand">Four sides of health.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-neutral-600 leading-relaxed">
              The assessment rolls up into a single overall health score, with clear signals for what's going well and
              what needs attention. The top three areas to improve become the focus of the plan.
            </p>
            <ul className="mt-5 space-y-2 text-sm">
              {[["#178A00", "All is well"], ["#F8A424", "Getting there"], ["#D92D20", "Needs improvement"]].map(([c, l]) => (
                <li key={l} className="flex items-center gap-2 text-neutral-700"><span className="w-3 h-3 rounded-full" style={{ background: c }} />{l}</li>
              ))}
            </ul>
          </Reveal>
        </div>
        <div ref={ref}>
          <Reveal delay={120}>
            <div className="relative rounded-[2rem] bg-white shadow-2xl shadow-brand/10 ring-1 ring-black/5 p-6 sm:p-8 overflow-hidden">
              <Blob className="w-56 h-56 bg-brand-soft -top-24 -right-24" />
              <div className="relative flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-neutral-400">Sample dashboard</div>
                  <div className="font-display text-2xl font-bold text-neutral-900">Overall health score</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-20 h-20 rounded-full bg-brand text-white flex items-center justify-center text-3xl font-bold shadow-lg shadow-brand/30 tabular-nums">{overall}</div>
                </div>
              </div>
              <div className="relative mt-8 grid grid-cols-2 sm:grid-cols-4 gap-6">
                <ScoreRing value={60} label="Physical" status="mid" run={seen} delay={0} />
                <ScoreRing value={64} label="Functional" status="mid" run={seen} delay={120} />
                <ScoreRing value={36} label="Clinical" status="low" run={seen} delay={240} />
                <ScoreRing value={86} label="Mental" status="good" run={seen} delay={360} />
              </div>
              <div className="relative mt-8 rounded-2xl bg-panel p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-brand">Top 3 areas to improve</div>
                <ol className="mt-2 grid sm:grid-cols-3 gap-2 text-sm">
                  {["Blood sugar control", "Breathing capacity", "Lower body strength"].map((t, k) => (
                    <li key={t} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2">
                      <span className="w-6 h-6 rounded-full bg-accent text-neutral-900 text-xs font-bold flex items-center justify-center">{k + 1}</span>{t}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const TOOLS = [
  {
    tag: "Exercise library", icon: BookOpen, clip: "library", tone: "brand",
    title: "Learn each move.\nDo it with confidence.",
    body: "A growing library of senior-safe exercises, each with simple steps and a short demo you can watch before you start.",
    points: ["140+ exercises with pictures", "Grouped by body area and type", "Beginner, intermediate and advanced", "Demo videos for every move"],
  },
  {
    tag: "Plan builder", icon: Dumbbell, clip: "planner", tone: "accent",
    title: "A plan that fits.\nAnd changes as they do.",
    body: "Warm-ups and main exercises are picked for the person's level, then easy to swap, reshuffle or progress over time.",
    points: ["Plans matched to level", "Swap or reshuffle in one tap", "Save and reuse plans", "Print or share as a PDF"],
  },
  {
    tag: "Progress tracking", icon: BarChart3, clip: "progress", tone: "brand",
    title: "Log the session.\nWatch the trend.",
    body: "Every session is recorded so seniors, coaches and families can see how active someone has been at a glance.",
    points: ["One-tap session logging", "30-day activity signals", "Reports across the programme", "Export to Excel or Sheets"],
  },
];

function Tools() {
  return (
    <section id="tools" className="relative bg-neutral-950 text-white scroll-mt-20 overflow-hidden">
      <Blob className="lp-float w-[30rem] h-[30rem] bg-brand-logo/25 blur-3xl -top-40 -left-40" />
      <Blob className="lp-float-slow w-[26rem] h-[26rem] bg-accent/20 blur-3xl -bottom-40 -right-20" />
      <div className="relative max-w-6xl mx-auto px-5 py-20">
        <div className="grid md:grid-cols-2 gap-6 items-end">
          <div>
            <Reveal><div className="text-xs font-bold tracking-[0.18em] uppercase text-accent">The tools inside</div></Reveal>
            <Reveal delay={80}>
              <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05]">
                Everything to move well.<br /><span className="text-brand-logo">Nothing to get lost in.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={160}>
            <p className="text-neutral-400 leading-relaxed md:max-w-md md:ml-auto">
              Large text, big buttons and plain words, designed with older users in mind and just as quick for the coaches who support them.
            </p>
          </Reveal>
        </div>
        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {TOOLS.map((t, k) => {
            const Icon = t.icon;
            return (
              <Reveal key={t.tag} delay={k * 120}>
                <article className="lp-card group h-full rounded-[1.75rem] bg-white/[0.06] ring-1 ring-white/10 backdrop-blur overflow-hidden hover:bg-white/[0.09] transition-colors">
                  <VideoSlot src={CLIPS[t.clip]} label={`${t.tag} clip`} tone={t.tone} className="aspect-[16/10]" />
                  <div className="p-6">
                    <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-brand-logo">
                      <Icon size={15} aria-hidden="true" /> {t.tag}
                    </div>
                    <h3 className="mt-3 text-xl font-semibold leading-snug whitespace-pre-line">{t.title}</h3>
                    <p className="mt-3 text-sm text-neutral-400 leading-relaxed">{t.body}</p>
                    <ul className="mt-5 space-y-2 text-sm border-t border-white/10 pt-4">
                      {t.points.map((p) => (
                        <li key={p} className="flex items-center gap-2 text-neutral-200">
                          <ArrowUpRight size={14} className="text-accent shrink-0" aria-hidden="true" />{p}
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
        <Reveal delay={200} className="mt-14">
          <ExerciseMarquee />
        </Reveal>
      </div>
    </section>
  );
}

const GOALS = [
  { emoji: "🏏", text: "Play cricket with the grandchildren" },
  { emoji: "⛰️", text: "A family holiday in the hills" },
  { emoji: "🙏", text: "The pilgrimage they've always planned" },
];

function Goals() {
  return (
    <section className="relative max-w-6xl mx-auto px-5 py-20">
      <div className="grid lg:grid-cols-2 gap-10 items-center">
        <Reveal>
          <div className="relative">
            <div className="absolute -inset-3 rounded-[2.4rem] bg-gradient-to-br from-accent-soft to-brand-soft -rotate-2" aria-hidden="true" />
            <div className="relative rounded-[2rem] bg-white ring-1 ring-black/5 shadow-xl p-6">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold tracking-[0.16em] uppercase text-accent-deep">Goal sheet</div>
                <Target size={18} className="text-accent-deep" aria-hidden="true" />
              </div>
              <div className="mt-1 font-display text-xl font-bold text-neutral-900">Things I want to do in the next 1–2 years</div>
              <ul className="mt-4 space-y-2">
                {GOALS.map((g, k) => (
                  <Reveal as="li" key={g.text} delay={150 + k * 120}>
                    <div className="flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
                      <span className="text-2xl" aria-hidden="true">{g.emoji}</span>
                      <span className="font-medium text-neutral-800">{g.text}</span>
                    </div>
                  </Reveal>
                ))}
              </ul>
              <div className="mt-5 text-[11px] font-bold tracking-[0.16em] uppercase text-brand">Becomes health targets</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {["Leg strength and balance", "Heart fitness", "7 hours of good sleep", "Healthy HbA1c"].map((t) => (
                  <span key={t} className="px-3 py-1.5 rounded-full bg-brand-soft text-brand text-sm font-medium">{t}</span>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
        <div>
          <Reveal><Kicker>Built around life goals</Kicker></Reveal>
          <Reveal delay={80}>
            <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
              It starts with what<br /><span className="text-brand">they want to do next.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-neutral-600 leading-relaxed">
              Health targets mean more when they're tied to something real. Every Ashiken plan begins with a conversation
              about life goals, then works backwards to the strength, balance and stamina needed to get there.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Coaches({ onLogin }) {
  const items = [
    { icon: Users, title: "All your seniors in one list", body: "See who's on track, who's slipping and who hasn't started." },
    { icon: HeartPulse, title: "Health details on hand", body: "Profile, level and history before every session." },
    { icon: FileDown, title: "Plans ready to hand over", body: "Print or share a plan as a PDF in seconds." },
    { icon: Brain, title: "Programme-wide reports", body: "Admins see activity by coach and export it all." },
  ];
  return (
    <section id="coaches" className="relative scroll-mt-20">
      <div className="max-w-6xl mx-auto px-5 pb-20">
        <Reveal>
          <div className="relative rounded-[2.25rem] bg-gradient-to-br from-brand to-[#0B6570] text-white p-8 sm:p-12 overflow-hidden">
            <Blob className="lp-float w-72 h-72 bg-white/10 -top-24 -right-24" />
            <Blob className="lp-float-slow w-56 h-56 bg-accent/30 -bottom-24 left-1/3" />
            <div className="relative grid lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
              <div>
                <div className="text-xs font-bold tracking-[0.18em] uppercase text-accent">For Care Coaches and programmes</div>
                <h2 className="mt-3 font-display font-bold text-4xl leading-[1.05]">Look after more people.<br />Miss nothing.</h2>
                <p className="mt-4 text-white/80 leading-relaxed">
                  Care Coaches get a clear view of every senior they support. Admins approve new coaches, assign seniors and track the whole programme.
                </p>
                <button onClick={onLogin}
                  className="mt-6 inline-flex items-center gap-2 min-h-12 px-6 rounded-full bg-white text-brand font-semibold hover:bg-accent-soft transition-colors">
                  Join as a Care Coach <ArrowRight size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {items.map((it, k) => {
                  const Icon = it.icon;
                  return (
                    <Reveal key={it.title} delay={k * 100}>
                      <div className="h-full rounded-2xl bg-white/10 ring-1 ring-white/15 p-5 hover:bg-white/15 transition-colors">
                        <Icon size={22} className="text-accent" aria-hidden="true" />
                        <div className="mt-3 font-semibold">{it.title}</div>
                        <div className="mt-1 text-sm text-white/70">{it.body}</div>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Anywhere() {
  return (
    <section className="relative bg-accent-soft/60 overflow-hidden">
      <Blob className="lp-float-slow w-96 h-96 bg-accent/15 -top-32 -left-32" />
      <div className="relative max-w-6xl mx-auto px-5 py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <Reveal><Kicker>From the screen to the living room</Kicker></Reveal>
          <Reveal delay={80}>
            <h2 className="mt-3 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
              On the phone.<br /><span className="text-brand">On paper. On track.</span>
            </h2>
          </Reveal>
          <Reveal delay={160}>
            <p className="mt-5 text-neutral-600 leading-relaxed">
              Use Ashiken Care in any browser or as an Android app. Prefer paper? Print the plan or send it as a PDF to
              anyone in the family.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-sm">
              {[[Smartphone, "Android app"], [Sparkles, "Works in any browser"], [FileDown, "Print or PDF"]].map(([Icon, l]) => (
                <span key={l} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white ring-1 ring-black/5 text-neutral-700 font-medium">
                  <Icon size={16} className="text-brand" aria-hidden="true" />{l}
                </span>
              ))}
            </div>
          </Reveal>
        </div>
        <Reveal delay={120} className="flex justify-center">
          <div className="relative">
            <div className="lp-float absolute -left-10 top-16 z-10 rounded-2xl bg-white shadow-xl ring-1 ring-black/5 px-4 py-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#178A00] text-white flex items-center justify-center text-sm font-bold">12</span>
              <span className="text-xs leading-tight"><b className="block text-neutral-900">Sessions this month</b><span className="text-[#178A00] font-semibold">All is well</span></span>
            </div>
            <div className="lp-float-slow absolute -right-8 bottom-20 z-10 rounded-2xl bg-white shadow-xl ring-1 ring-black/5 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-neutral-800">
              <CalendarCheck size={18} className="text-brand" aria-hidden="true" /> Session logged
            </div>
            <div className="w-64 sm:w-72 rounded-[2.75rem] bg-neutral-900 p-3 shadow-2xl">
              <div className="rounded-[2.1rem] overflow-hidden bg-white">
                <div className="h-6 flex justify-center items-center"><span className="w-20 h-1.5 rounded-full bg-neutral-200" /></div>
                <VideoSlot src={CLIPS.phone} label="App clip" className="aspect-[9/17]" />
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta({ onLogin }) {
  return (
    <section className="relative max-w-6xl mx-auto px-5 py-20 text-center">
      <Reveal>
        <img src="brand/ashiken-mark.png" alt="" className="w-14 h-14 mx-auto object-contain lp-pulse" />
        <h2 className="mt-5 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
          The blessing of good health<br /><span className="lp-gradient-text">starts with one session.</span>
        </h2>
        <p className="mt-4 text-neutral-500 max-w-xl mx-auto">Create a free account and build a plan today, or sign in to pick up where you left off.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button onClick={onLogin}
            className="lp-shine relative overflow-hidden inline-flex items-center gap-2 min-h-12 px-7 rounded-full bg-brand text-white font-semibold shadow-lg shadow-brand/25 hover:bg-[#0B6570] transition-colors">
            Get started free <ArrowRight size={18} aria-hidden="true" />
          </button>
          <button onClick={onLogin}
            className="inline-flex items-center gap-2 min-h-12 px-7 rounded-full border-2 border-brand/25 text-brand font-semibold hover:border-brand hover:bg-brand-tint transition-colors">
            <LogIn size={18} aria-hidden="true" /> Log in
          </button>
        </div>
      </Reveal>
    </section>
  );
}

function Footer({ onLogin }) {
  return (
    <footer className="bg-panel">
      <div className="h-[3px] bg-gradient-to-r from-brand-logo to-accent" />
      <div className="max-w-6xl mx-auto px-5 py-12 grid sm:grid-cols-[1.4fr_1fr_1fr] gap-8 text-sm">
        <div>
          <img src="brand/ashiken-logo.png" alt="Ashiken — Blessing of Good Health" className="w-36 h-auto" />
          <p className="mt-3 text-neutral-500 max-w-xs">Safe, personal exercise plans that help seniors stay strong and independent.</p>
        </div>
        <div>
          <div className="font-bold text-neutral-900">Explore</div>
          <ul className="mt-3 space-y-2 text-neutral-600">
            {NAV_LINKS.map((l) => <li key={l.href}><a href={l.href} className="hover:text-brand">{l.label}</a></li>)}
          </ul>
        </div>
        <div>
          <div className="font-bold text-neutral-900">Account</div>
          <ul className="mt-3 space-y-2 text-neutral-600">
            <li><button onClick={onLogin} className="hover:text-brand">Log in</button></li>
            <li><button onClick={onLogin} className="hover:text-brand">Create an account</button></li>
            {SUPPORT_EMAIL && <li><a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-brand">Contact support</a></li>}
            <li><a href={`${WEB_URL}/privacy.html`} className="hover:text-brand">Privacy policy</a></li>
            <li><a href={`${WEB_URL}/delete-account.html`} className="hover:text-brand">Delete your account</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-black/5">
        <div className="max-w-6xl mx-auto px-5 py-5 text-xs text-neutral-400">© {new Date().getFullYear()} {ORG_NAME}. All rights reserved.</div>
      </div>
    </footer>
  );
}

let introShown = false; // only play the intro once per page load

export function LandingScreen({ onLogin }) {
  const [intro, setIntro] = useState(!introShown);
  useEffect(() => { introShown = true; }, []);
  return (
    <div className="lp min-h-screen bg-white">
      {intro && <Intro onDone={() => setIntro(false)} />}
      <Header onLogin={onLogin} />
      <main>
        <Hero onLogin={onLogin} />
        <AudienceStrip />
        <Why />
        <Pathway />
        <Dashboard />
        <Tools />
        <Goals />
        <Coaches onLogin={onLogin} />
        <Anywhere />
        <FinalCta onLogin={onLogin} />
      </main>
      <Footer onLogin={onLogin} />
    </div>
  );
}
