import React from "react";
import { ArrowLeft, X } from "lucide-react";
import { TIER_COLOR } from "../lib/engine.js";

export function Pill({ children, color }) {
  return (
    <span className="inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border"
      style={{ background: color.bg, color: color.text, borderColor: color.ring }}>
      {children}
    </span>
  );
}

export function TierPill({ tier }) {
  const label = tier === "AdvancedPlus" ? "Advanced+" : tier;
  return <Pill color={TIER_COLOR[tier] || TIER_COLOR.Beginner}>{label}</Pill>;
}

export function SectionCard({ title, subtitle, children, className = "", right }) {
  return (
    <div className={"rounded-3xl bg-panel p-4 sm:p-5 " + className}>
      {(title || right) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-sm font-bold uppercase tracking-wide text-brand">{title}</h3>}
            {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function NumberField({ label, value, onChange, min, max, step = 1, suffix }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-600">{label}</span>
      <div className="flex items-center gap-2">
        <input type="number" inputMode="numeric" value={value} min={min} max={max} step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-24 px-2 py-2 text-sm" />
        {suffix && <span className="text-xs text-neutral-400">{suffix}</span>}
      </div>
    </label>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-neutral-600">{label}</span>
      {children}
      {hint && <span className="text-xs text-neutral-400">{hint}</span>}
    </label>
  );
}

// Fields get their filled look (grey fill, teal outline when focused) from index.css.
export const inputCls = "w-full px-3 py-2.5 text-sm";

export function Button({ variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-brand text-white hover:bg-[#0B6570] disabled:opacity-50",
    outline: "border border-brand text-brand bg-white hover:bg-brand-soft disabled:opacity-50",
    ghost: "text-neutral-600 hover:bg-neutral-100",
    danger: "border border-red-300 text-red-700 bg-white hover:bg-red-50",
  };
  return <button className={"inline-flex items-center justify-center gap-1.5 min-h-11 px-4 py-2.5 rounded-xl text-sm font-medium transition " + styles[variant] + " " + className} {...props} />;
}

export function ErrorBox({ error, onClose }) {
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm p-3 flex justify-between gap-3">
      <span>{String(error.message || error)}</span>
      {onClose && <button onClick={onClose} className="text-red-400" aria-label="Dismiss"><X size={16} /></button>}
    </div>
  );
}

export function Notice({ children, tone = "amber" }) {
  const tones = {
    amber: "border-amber-300 bg-amber-50 text-amber-900",
    green: "border-brand/30 bg-brand-soft text-brand",
    stone: "border-neutral-200 bg-neutral-50 text-neutral-600",
  };
  return <div className={"rounded-xl border text-sm p-3 " + tones[tone]}>{children}</div>;
}

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-neutral-500">
      <span className="w-4 h-4 border-2 border-neutral-300 border-t-brand rounded-full animate-spin" />
      {label}
    </div>
  );
}

export function PageTitle({ title, subtitle, onBack, right, kicker }) {
  return (
    <div className="no-print flex items-start justify-between gap-3 flex-wrap">
      <div className="flex items-start gap-2 min-w-0">
        {onBack && (
          <button onClick={onBack} className="mt-0.5 -ml-1 px-2 py-1 rounded-lg text-neutral-500 hover:bg-neutral-100 leading-none" aria-label="Back"><ArrowLeft size={20} /></button>
        )}
        <div className="min-w-0">
          {kicker && <div className="font-display text-xl font-bold text-accent-deep leading-tight">{kicker}</div>}
          <h1 className="font-display text-3xl font-bold text-brand leading-tight truncate">{title}</h1>
          {subtitle && <p className="text-neutral-500 text-sm mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="flex gap-2 flex-wrap">{right}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="no-print flex gap-1 overflow-x-auto border-b border-neutral-200 -mx-1 px-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={"px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px " +
            (value === t.id ? "border-brand text-brand" : "border-transparent text-neutral-500 hover:text-neutral-700")}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function formatDate(d) {
  if (!d) return "—";
  const dt = typeof d === "string" && d.length === 10 ? new Date(d + "T00:00:00") : new Date(d);
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// Role names as shown to people. In the database a Care Coach's role is stored
// as "supervisor" (the original name) — only the label changed.
export function roleLabel(role) {
  return role === "admin" ? "Admin" : role === "user" ? "General user" : "Care Coach";
}

/* ---------- brand shapes ----------
   The large teal and orange part-circles from the corners of the brand schematic.
   Purely decorative; hidden when printing. */
export function BrandShapes({ className = "", small = false }) {
  return (
    <div aria-hidden="true" className={"no-print pointer-events-none inset-0 overflow-hidden " + (className.includes("fixed") ? "" : "absolute ") + className}>
      <div className={"absolute rounded-full bg-brand-logo " + (small ? "-top-16 -left-16 w-36 h-36" : "-top-28 -left-28 w-64 h-64")} />
      <div className={"absolute rounded-full bg-accent " + (small ? "-bottom-14 -right-14 w-32 h-32" : "-bottom-24 -right-20 w-56 h-56")} />
    </div>
  );
}

/* ---------- status colours ----------
   Same traffic-light scheme as the schematic's health dashboard. */
export const STATUS = {
  good: { circle: "bg-[#178A00] text-white", bar: "bg-[#178A00]", text: "text-[#178A00]", label: "All is well" },
  mid: { circle: "bg-accent text-neutral-900", bar: "bg-accent", text: "text-accent-ink", label: "Getting there" },
  low: { circle: "bg-[#D92D20] text-white", bar: "bg-[#D92D20]", text: "text-[#D92D20]", label: "Needs attention" },
  brand: { circle: "bg-brand text-white", bar: "bg-brand", text: "text-brand", label: "" },
};

// How many sessions in the last 30 days count as "on track". About two a week is
// treated as all is well. Change the numbers here to change it everywhere.
export const ACTIVITY_GOOD = 8;
export function activityStatus(sessions30) {
  if (sessions30 >= ACTIVITY_GOOD) return "good";
  if (sessions30 >= 1) return "mid";
  return "low";
}

/* A big number in a coloured circle, an uppercase label, and an optional status
   line and progress bar (progress is 0–1). */
export function ScoreTile({ value, label, status = "brand", progress, statusLabel }) {
  const st = STATUS[status];
  const shown = statusLabel !== undefined ? statusLabel : st.label;
  return (
    <div className="rounded-3xl bg-panel p-3 sm:p-4 flex flex-col items-center text-center gap-2">
      <div className={"w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center text-2xl sm:text-3xl font-bold " + st.circle}>{value}</div>
      <div className="text-[11px] sm:text-xs font-bold uppercase tracking-wide text-neutral-600 leading-tight">{label}</div>
      {shown && <div className={"text-[11px] font-bold uppercase tracking-wide " + st.text}>{shown}</div>}
      {progress !== undefined && (
        <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
          <div className={"h-full rounded-full " + st.bar} style={{ width: Math.max(0, Math.min(1, progress)) * 100 + "%" }} />
        </div>
      )}
    </div>
  );
}

/* ---------- avatars ----------
   Initials in a coloured circle with a small role badge, so people are easy to
   tell apart at a glance. */
const AVATAR_TONES = {
  admin: "bg-brand text-white",
  supervisor: "bg-brand-logo text-white",
  user: "bg-accent text-neutral-900",
};
export function initials(name, email) {
  const src = (name || "").trim() || (email || "?").split("@")[0];
  const parts = src.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w[0] || ""));
  return ((parts[0] || "?")[0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
export function Avatar({ name, email, role = "supervisor", size = 48, badge: Badge, muted = false }) {
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <div className={"w-full h-full rounded-full flex items-center justify-center font-bold ring-4 ring-white " + (muted ? "bg-neutral-300 text-neutral-600" : AVATAR_TONES[role] || AVATAR_TONES.supervisor)}
        style={{ fontSize: size * 0.34, paddingRight: Badge ? size * 0.04 : 0 }} aria-hidden="true">{initials(name, email)}</div>
      {Badge && (
        <span className="absolute rounded-full bg-white flex items-center justify-center shadow-sm" aria-hidden="true"
          style={{ width: Math.round(size * 0.36), height: Math.round(size * 0.36), right: -Math.round(size * 0.1), bottom: -Math.round(size * 0.06) }}>
          <Badge size={Math.round(size * 0.22)} className="text-brand" strokeWidth={2.5} />
        </span>
      )}
    </div>
  );
}
