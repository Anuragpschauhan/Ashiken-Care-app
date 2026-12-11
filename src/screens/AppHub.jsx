import React from "react";
import {
  ArrowLeft, ArrowRight, BarChart3, CalendarCheck, CheckCircle2, ClipboardList, Clock, Dumbbell, HeartPulse,
  Salad, Sparkles, Users, UtensilsCrossed,
} from "lucide-react";
import { Reveal, Kicker, Blob } from "./Landing.jsx";

/* ============================================================================
   App chooser, at #apps. The landing page's "Log in" / "Get started" buttons
   lead here. Ashiken Care opens the sign-in screen; the other two apps are
   placeholders (#apps/<id>) until they are built or linked.
   To link a finished app, set its `url` below: the card then opens it.
   ========================================================================== */
export const APPS = [
  {
    id: "proactive-care",
    name: "Proactive Care",
    tag: "For Care Coaches",
    tone: "brand",
    icon: HeartPulse,
    art: "illustrations/app-proactive-care.svg",
    title: "A longitudinal health profile for every senior.",
    body: "Care Coaches keep one living record of each senior's assessments, health scores and check-ins, and see how they change over months and years.",
    points: ["Assessments and health scores over time", "Monthly reviews and referrals", "One profile shared across the care team"],
    url: "",
  },
  {
    id: "thali",
    name: "Thali",
    tag: "For coaches and users",
    tone: "accent",
    icon: UtensilsCrossed,
    art: "illustrations/app-thali.svg",
    title: "Track meals. Improve the diet plan.",
    body: "Log what's on the plate each day, follow a diet plan set with a Care Coach, and get simple nudges towards healthier Indian meals.",
    points: ["Daily meal logging", "Diet plans from your Care Coach", "Progress against health targets"],
    url: "",
  },
  {
    id: "care",
    name: "Care",
    tag: "For coaches and users",
    tone: "brand",
    icon: Dumbbell,
    art: "illustrations/standing-squat.svg",
    title: "A customised exercise regimen, safe at home.",
    body: "Senior-safe exercise plans matched to each person's level and goals, with step-by-step guidance and session tracking.",
    points: ["140+ senior-safe exercises", "Plans matched to level", "Session logging and reports"],
    live: true,
  },
];

const POINT_ICONS = [ClipboardList, CalendarCheck, BarChart3];

function BrandName({ app, className = "" }) {
  return (
    <span className={"font-display font-bold " + className}>
      <span className="text-brand">Ashi</span><span className="text-accent-deep">ken</span>{" "}
      <span className="text-neutral-900">{app}</span>
    </span>
  );
}

function HubHeader({ onBack, backLabel }) {
  return (
    <header className="sticky top-0 z-50 safe-top bg-white/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center gap-4">
        <a href="#apps" className="flex items-center gap-2 shrink-0" aria-label="All Ashiken apps">
          <img src="brand/ashiken-mark.png" alt="" className="w-9 h-9 object-contain" />
          <span className="font-display text-lg sm:text-xl font-bold leading-none">
            <span className="text-brand">Ashi</span><span className="text-accent-deep">ken</span>
          </span>
        </a>
        <button onClick={onBack}
          className="ml-auto inline-flex items-center gap-2 min-h-11 px-4 rounded-full border-2 border-brand/20 text-brand text-sm font-semibold hover:border-brand hover:bg-brand-tint transition-colors">
          <ArrowLeft size={16} aria-hidden="true" /> {backLabel}
        </button>
      </div>
      <div className="h-[3px] bg-gradient-to-r from-brand-logo via-brand-logo to-accent" />
    </header>
  );
}

function AppCard({ app, onOpen, delay }) {
  const Icon = app.icon;
  const accent = app.tone === "accent";
  const ready = app.live || !!app.url;
  return (
    <Reveal delay={delay} className="h-full">
      <button onClick={onOpen}
        className={"lp-card group relative h-full w-full text-left flex flex-col rounded-[1.75rem] bg-white overflow-hidden ring-1 transition-shadow " +
          (app.live ? "ring-brand/30 shadow-2xl shadow-brand/15" : "ring-black/5 shadow-xl shadow-brand/5 hover:shadow-2xl hover:shadow-brand/10")}>
        <div className={"relative " + (accent ? "bg-accent-soft/50" : "bg-brand-tint")}>
          <img src={app.art} alt="" className="w-full aspect-[220/128] object-contain mix-blend-multiply pt-10 px-2" />
          <span className={"absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide " +
            (ready ? "bg-brand text-white" : "bg-white text-neutral-600 ring-1 ring-black/5")}>
            {ready ? <><CheckCircle2 size={13} aria-hidden="true" /> Available now</> : <><Clock size={13} aria-hidden="true" /> Coming soon</>}
          </span>
        </div>
        <div className="flex-1 flex flex-col p-6">
          <div className={"flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase " + (accent ? "text-accent-deep" : "text-brand")}>
            <Icon size={15} aria-hidden="true" /> {app.tag}
          </div>
          <h2 className="mt-2 text-2xl leading-tight"><BrandName app={app.name} /></h2>
          <p className="mt-2 font-semibold text-neutral-800 leading-snug">{app.title}</p>
          <p className="mt-2 text-sm text-neutral-500 leading-relaxed">{app.body}</p>
          <ul className="mt-5 mb-6 space-y-2 text-sm border-t border-neutral-100 pt-4">
            {app.points.map((p, k) => {
              const P = POINT_ICONS[k % POINT_ICONS.length];
              return (
                <li key={p} className="flex items-center gap-2 text-neutral-700">
                  <P size={15} className={accent ? "text-accent-deep shrink-0" : "text-brand shrink-0"} aria-hidden="true" />{p}
                </li>
              );
            })}
          </ul>
          <span className={"mt-auto self-start inline-flex items-center gap-2 min-h-11 px-5 rounded-full text-sm font-semibold transition-all " +
            (app.live ? "lp-shine relative overflow-hidden bg-brand text-white shadow-lg shadow-brand/25 group-hover:bg-[#0B6570]"
              : "border-2 border-brand/20 text-brand group-hover:border-brand group-hover:bg-brand-tint")}>
            {app.live ? "Log in to Ashiken Care" : ready ? "Open app" : "Take a look"}
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </button>
    </Reveal>
  );
}

// The three-app chooser.
export function AppHubScreen({ onHome, onOpenCare, onOpenApp }) {
  return (
    <div className="lp min-h-screen bg-white flex flex-col">
      <HubHeader onBack={onHome} backLabel="Back to home" />
      <main className="relative flex-1 overflow-hidden">
        <Blob className="lp-float w-80 h-80 bg-brand-logo/15 -top-24 -left-28" />
        <Blob className="lp-float-slow w-[26rem] h-[26rem] bg-accent/15 top-1/3 -right-40" />
        <section className="relative max-w-6xl mx-auto px-5 pt-12 pb-20 md:pt-16">
          <div className="text-center max-w-2xl mx-auto">
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full bg-accent-soft text-accent-ink px-3 py-1 text-xs font-bold tracking-wide">
                <Sparkles size={14} aria-hidden="true" /> One family of apps
              </div>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-5 font-display font-bold text-4xl sm:text-5xl leading-[1.05] text-neutral-900">
                Where would you<br /><span className="lp-gradient-text">like to start?</span>
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-4 text-neutral-500 leading-relaxed">
                Health profile, diet and exercise: three Ashiken apps that work together for seniors, families and Care Coaches.
              </p>
            </Reveal>
          </div>

          <div className="mt-12 grid md:grid-cols-3 gap-6 items-stretch">
            {APPS.map((app, k) => (
              <AppCard key={app.id} app={app} delay={120 + k * 120}
                onOpen={() => {
                  if (app.live) onOpenCare();
                  else if (app.url) window.location.href = app.url;
                  else onOpenApp(app.id);
                }} />
            ))}
          </div>

          <Reveal delay={300}>
            <div className="mt-12 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-neutral-500">
              <span className="inline-flex items-center gap-1.5"><Users size={16} className="text-brand" aria-hidden="true" /> Built for seniors and Care Coaches</span>
              <span className="inline-flex items-center gap-1.5"><Salad size={16} className="text-brand" aria-hidden="true" /> Diet, exercise and health in one place</span>
            </div>
          </Reveal>
        </section>
      </main>
      <HubFooter />
    </div>
  );
}

// Placeholder for an app that isn't available yet.
export function ComingSoonScreen({ appId, onBack, onOpenCare }) {
  const app = APPS.find((a) => a.id === appId && !a.live);
  if (!app) return null; // App.jsx only routes here for known placeholder apps
  const Icon = app.icon;
  const accent = app.tone === "accent";
  return (
    <div className="lp min-h-screen bg-white flex flex-col">
      <HubHeader onBack={onBack} backLabel="All apps" />
      <main className="relative flex-1 overflow-hidden">
        <Blob className="lp-float w-80 h-80 bg-brand-logo/15 -top-24 -right-28" />
        <Blob className="lp-float-slow w-96 h-96 bg-accent/15 -bottom-40 -left-32" />
        <section className="relative max-w-5xl mx-auto px-5 py-12 md:py-20 grid md:grid-cols-2 gap-10 items-center">
          <Reveal>
            <div className="relative">
              <div className={"absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br opacity-80 rotate-2 " + (accent ? "from-accent-soft to-brand-soft" : "from-brand-soft to-accent-soft")} aria-hidden="true" />
              <div className="relative rounded-[2rem] bg-white shadow-2xl shadow-brand/10 ring-1 ring-black/5 overflow-hidden">
                <img src={app.art} alt="" className="w-full aspect-[220/128] object-contain" />
              </div>
            </div>
          </Reveal>
          <div>
            <Reveal>
              <div className="inline-flex items-center gap-2 rounded-full bg-accent-soft text-accent-ink px-3 py-1 text-xs font-bold tracking-wide">
                <Clock size={14} aria-hidden="true" /> Coming soon
              </div>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-5 text-4xl sm:text-5xl leading-[1.05]"><BrandName app={`${app.name} App`} /></h1>
              <Kicker className="mt-3">{app.tag}</Kicker>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-4 text-lg font-semibold text-neutral-800">{app.title}</p>
              <p className="mt-2 text-neutral-500 leading-relaxed">{app.body}</p>
              <ul className="mt-5 space-y-2 text-sm">
                {app.points.map((p) => (
                  <li key={p} className="flex items-center gap-2 text-neutral-700">
                    <Icon size={15} className={accent ? "text-accent-deep" : "text-brand"} aria-hidden="true" />{p}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={240} className="mt-8 flex flex-wrap gap-3">
              <button onClick={onBack}
                className="inline-flex items-center gap-2 min-h-12 px-6 rounded-full border-2 border-brand/25 text-brand font-semibold hover:border-brand hover:bg-brand-tint transition-colors">
                <ArrowLeft size={18} aria-hidden="true" /> All apps
              </button>
              <button onClick={onOpenCare}
                className="lp-shine relative overflow-hidden inline-flex items-center gap-2 min-h-12 px-6 rounded-full bg-brand text-white font-semibold shadow-lg shadow-brand/25 hover:bg-[#0B6570] transition-colors">
                Open Ashiken Care <ArrowRight size={18} aria-hidden="true" />
              </button>
            </Reveal>
          </div>
        </section>
      </main>
      <HubFooter />
    </div>
  );
}

function HubFooter() {
  return (
    <footer className="bg-panel">
      <div className="h-[3px] bg-gradient-to-r from-brand-logo to-accent" />
      <div className="max-w-6xl mx-auto px-5 py-5 text-xs text-neutral-400">
        © {new Date().getFullYear()} {import.meta.env.VITE_ORG_NAME || "Ashiken"}. All rights reserved.
      </div>
    </footer>
  );
}
