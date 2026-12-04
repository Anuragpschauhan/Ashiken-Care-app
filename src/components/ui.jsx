import React from "react";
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
    <div className={"rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 " + className}>
      {(title || right) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="font-semibold text-stone-800">{title}</h3>}
            {subtitle && <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>}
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
      <span className="text-stone-600">{label}</span>
      <div className="flex items-center gap-2">
        <input type="number" inputMode="numeric" value={value} min={min} max={max} step={step}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-24 px-2 py-2 rounded-lg border border-stone-300 text-sm" />
        {suffix && <span className="text-xs text-stone-400">{suffix}</span>}
      </div>
    </label>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-stone-600">{label}</span>
      {children}
      {hint && <span className="text-xs text-stone-400">{hint}</span>}
    </label>
  );
}

export const inputCls = "w-full px-3 py-2.5 rounded-lg border border-stone-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/30";

export function Button({ variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-brand text-white disabled:opacity-50",
    outline: "border border-brand text-brand bg-white disabled:opacity-50",
    ghost: "text-stone-600 hover:bg-stone-100",
    danger: "border border-red-300 text-red-700 bg-white hover:bg-red-50",
  };
  return <button className={"px-4 py-2.5 rounded-xl text-sm font-medium transition " + styles[variant] + " " + className} {...props} />;
}

export function ErrorBox({ error, onClose }) {
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm p-3 flex justify-between gap-3">
      <span>{String(error.message || error)}</span>
      {onClose && <button onClick={onClose} className="text-red-400">✕</button>}
    </div>
  );
}

export function Notice({ children, tone = "amber" }) {
  const tones = {
    amber: "border-amber-300 bg-amber-50 text-amber-900",
    green: "border-[#BBD6BE] bg-[#EAF2EA] text-[#2F5B3A]",
    stone: "border-stone-200 bg-stone-50 text-stone-600",
  };
  return <div className={"rounded-xl border text-sm p-3 " + tones[tone]}>{children}</div>;
}

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500">
      <span className="w-4 h-4 border-2 border-stone-300 border-t-brand rounded-full animate-spin" />
      {label}
    </div>
  );
}

export function PageTitle({ title, subtitle, onBack, right }) {
  return (
    <div className="no-print flex items-start justify-between gap-3 flex-wrap">
      <div className="flex items-start gap-2 min-w-0">
        {onBack && (
          <button onClick={onBack} className="mt-0.5 -ml-1 px-2 py-1 rounded-lg text-stone-500 hover:bg-stone-100 text-lg leading-none" aria-label="Back">←</button>
        )}
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-bold text-stone-900 truncate">{title}</h1>
          {subtitle && <p className="text-stone-500 text-sm mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="flex gap-2 flex-wrap">{right}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="no-print flex gap-1 overflow-x-auto border-b border-stone-200 -mx-1 px-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)}
          className={"px-3.5 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px " +
            (value === t.id ? "border-brand text-brand" : "border-transparent text-stone-500 hover:text-stone-700")}>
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
