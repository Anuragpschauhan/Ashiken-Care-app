/* Plan builder + plan view — the original calculator's Plan and
   Preview & Print tabs, now working on one senior at a time. */
import React, { useMemo, useState } from "react";
import {
  CONDITIONS, LEVELS, colorFor, displayUrl, doseDefaultsFor, exclusionReasons,
  mainPool, warmupPool, excludedPool, swapCandidates, addCandidates, usedIdsInDay,
} from "../lib/engine.js";
import { ArrowLeftRight, Check, CircleDashed, Pencil, PlayCircle, Plus, Printer, Save, Shuffle, TrendingUp, X } from "lucide-react";
import { Pill, TierPill, SectionCard, NumberField, Button, formatDate } from "./ui.jsx";

export const DEFAULT_PLAN_SETTINGS = {
  level: "Beginner",
  activeConditionIds: [],
  lowerPct: 70,
  warmupPerDay: 4,
  exercisesPerDay: 10,
  days: 3,
  ...doseDefaultsFor("Beginner"),
};

/* ---------------- exercise card ---------------- */
export function ExerciseRow({ ex, settings, onRemove, onSwap, onEdit, note, lazy }) {
  const c = colorFor(ex);
  const isFlex = ex.type === "Flexibility" || ex.type === "Warm-up";
  const cue = (ex.levels && ex.levels[settings.level] && ex.levels[settings.level].cue) || "";
  const hasActions = onRemove || onSwap || onEdit;
  return (
    <div className="avoid-break rounded-2xl p-3 flex gap-3 bg-white">
      {ex.image ? (
        <img src={ex.image} alt="" loading={lazy ? "lazy" : "eager"} className="h-16 w-auto max-w-24 object-contain bg-neutral-50 rounded-lg flex-shrink-0 border border-neutral-200" />
      ) : (
        <div className="w-16 h-16 rounded-lg flex-shrink-0 flex items-center justify-center text-xs font-medium" style={{ background: c.bg, color: c.text }}>
          {ex.bodyRegion === "Lower Body" ? "LB" : ex.bodyRegion === "Upper Body" ? "UB" : ex.type === "Warm-up" ? "WU" : "CO"}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="font-medium text-sm text-neutral-800">{ex.name}</div>
          <div className="text-xs font-medium text-neutral-600 whitespace-nowrap">
            {isFlex ? (settings.hold + "s hold × " + settings.sets) : (settings.sets + " × " + settings.reps)}
          </div>
        </div>
        <div className="flex gap-1.5 mt-1 flex-wrap items-center">
          <Pill color={c}>{ex.bodyRegion}</Pill>
          <Pill color={c}>{ex.type}</Pill>
          <TierPill tier={ex.tier} />
          {ex.progressable && (
            <span className="inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border bg-neutral-50 text-neutral-500 border-neutral-200" title="Weight, hold-time, or reps can be increased — also offered at higher levels"><TrendingUp size={12} className="mr-1" aria-hidden="true" />progressable</span>
          )}
          {ex.videoUrl && (
            <a href={ex.videoUrl} target="_blank" rel="noreferrer" className="no-print video-link inline-flex items-center gap-1 text-xs font-medium text-brand underline"><PlayCircle size={14} aria-hidden="true" />Watch demo</a>
          )}
        </div>
        {cue && <p className="text-xs text-neutral-500 mt-1.5 leading-snug">{cue}</p>}
        {ex.videoUrl && (
          <p className="print-only text-[10px] mt-1 leading-snug">
            Video: <a href={ex.videoUrl} className="text-brand underline break-all">{displayUrl(ex.videoUrl)}</a>
          </p>
        )}
        {note && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mt-1.5">{note}</p>}
        {hasActions && (
          <div className="no-print flex gap-4 mt-2">
            {onSwap && <button onClick={onSwap} className="inline-flex items-center gap-1 text-xs text-brand font-medium py-1"><ArrowLeftRight size={14} aria-hidden="true" />Swap</button>}
            {onRemove && <button onClick={onRemove} className="inline-flex items-center gap-1 text-xs text-red-600 font-medium py-1"><X size={14} aria-hidden="true" />Remove</button>}
            {onEdit && <button onClick={onEdit} className="inline-flex items-center gap-1 text-xs text-neutral-500 font-medium py-1"><Pencil size={14} aria-hidden="true" />Edit</button>}
          </div>
        )}
      </div>
    </div>
  );
}

export function ExercisePicker({ candidates, onPick, onClose, title, noteFor }) {
  const [query, setQuery] = useState("");
  const filtered = candidates.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="no-print border border-brand/40 bg-brand-tint rounded-xl p-3 mt-2">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold text-neutral-700">{title}</div>
        <button onClick={onClose} className="inline-flex items-center gap-1 text-xs text-neutral-500 py-1"><X size={14} aria-hidden="true" />Close</button>
      </div>
      <input placeholder="Search exercises…" value={query} onChange={(e) => setQuery(e.target.value)}
        className="w-full px-2 py-2 rounded-lg border border-neutral-300 text-sm mb-2" />
      <div className="max-h-64 overflow-y-auto flex flex-col gap-1">
        {filtered.length === 0 && <p className="text-xs text-neutral-400 px-1">No eligible exercises match — try a different search, or adjust the level / precautions.</p>}
        {filtered.slice(0, 40).map((c) => (
          <button key={c.id} onClick={() => onPick(c)}
            className="text-left text-sm px-2 py-2 rounded-lg hover:bg-white border border-transparent hover:border-neutral-200 flex flex-col gap-0.5">
            <span className="flex items-center justify-between gap-2">
              <span className="text-neutral-700">{c.name}</span>
              <TierPill tier={c.tier} />
            </span>
            {noteFor && noteFor(c) && <span className="text-xs text-amber-700">{noteFor(c)}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function DaySection({ title, subtitle, color, dayIndex, section, list, day, settings, pool, openPicker, setOpenPicker, onRemove, onReplace, onAdd, emptyLabel, noteFor, readOnly }) {
  const picking = openPicker && openPicker.dayIndex === dayIndex && openPicker.section === section;
  const usedIds = usedIdsInDay(day);
  const swapTarget = picking && openPicker.mode === "swap" ? list.find((e) => e.id === openPicker.exId) : null;
  const candidates = !picking ? [] :
    openPicker.mode === "swap" && swapTarget ? swapCandidates(pool, swapTarget, usedIds) :
    addCandidates(pool, usedIds);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide" style={{ color }}>{title} ({list.length})</h3>
          {subtitle && <p className="text-xs text-neutral-400 mt-0.5">{subtitle}</p>}
        </div>
        {!readOnly && <button onClick={() => setOpenPicker({ dayIndex, section, mode: "add" })} className="no-print inline-flex items-center gap-1 text-xs text-brand font-medium flex-shrink-0 py-1"><Plus size={14} aria-hidden="true" />Add exercise</button>}
      </div>
      {picking && (
        <ExercisePicker
          candidates={candidates}
          title={openPicker.mode === "swap" ? "Replace “" + (swapTarget ? swapTarget.name : "") + "” with…" : "Add an exercise to this section"}
          onClose={() => setOpenPicker(null)}
          noteFor={noteFor}
          onPick={(chosen) => {
            if (openPicker.mode === "swap") onReplace(openPicker.exId, chosen);
            else onAdd(chosen);
          }}
        />
      )}
      <div className="grid sm:grid-cols-2 gap-2 mt-2">
        {list.map((ex, k) => (
          <ExerciseRow key={ex.id + "-" + k} ex={ex} settings={settings} note={noteFor && noteFor(ex)}
            onRemove={readOnly ? null : () => onRemove(ex.id)}
            onSwap={readOnly ? null : () => setOpenPicker({ dayIndex, section, mode: "swap", exId: ex.id })} />
        ))}
        {list.length === 0 && <p className="text-xs text-neutral-400">{emptyLabel}</p>}
      </div>
    </div>
  );
}

/* ---------------- plan builder (was the "Plan" tab) ---------------- */
export function PlanBuilder({ exercises, settings, setSettings, onGenerate, busy }) {
  const s = settings;
  const toggleCondition = (id) => {
    setSettings((prev) => ({
      ...prev,
      activeConditionIds: prev.activeConditionIds.includes(id)
        ? prev.activeConditionIds.filter((c) => c !== id)
        : [...prev.activeConditionIds, id],
    }));
  };
  const jointConditions = CONDITIONS.filter((c) => c.group === "Joint & medical conditions");
  const limbConditions = CONDITIONS.filter((c) => c.group === "Limb differences");

  const poolPreview = useMemo(() => {
    const safe = exercises.filter((e) => exclusionReasons(e, s.activeConditionIds).length === 0);
    return {
      total: exercises.length, safe: safe.length,
      main: mainPool(exercises, s).length, warmup: warmupPool(exercises, s).length, focus: excludedPool(exercises, s).length,
    };
  }, [exercises, s.level, s.activeConditionIds]);

  return (
    <div className="space-y-4">
      <SectionCard title="1. Difficulty level" subtitle="Plan generation fills each day from this level's own tier first, only reaching for a lower tier if there aren't enough native exercises.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {LEVELS.map((lvl) => (
            <button key={lvl}
              onClick={() => setSettings((p) => ({ ...p, level: lvl, ...doseDefaultsFor(lvl) }))}
              className={"rounded-xl border px-3 py-2.5 text-sm text-left transition " +
                (s.level === lvl ? "border-brand bg-brand-soft text-brand font-medium" : "border-neutral-300 text-neutral-600 hover:bg-neutral-50")}>
              <div className="font-medium">{lvl}</div>
              <div className="text-xs opacity-75 mt-0.5">
                {lvl === "Beginner" && "Beginner-tier main exercises only"}
                {lvl === "Intermediate" && "Medium-tier, plus progressable Beginner-tier"}
                {lvl === "Advanced" && "Advanced/Advanced+, plus any progressable lower tier"}
              </div>
            </button>
          ))}
        </div>
        <p className="text-xs text-neutral-500 mt-3">{poolPreview.main} main exercises + {poolPreview.warmup} warm-ups eligible at this level ({poolPreview.total - poolPreview.safe} of {poolPreview.total} excluded by precautions).</p>
      </SectionCard>

      <SectionCard title="2. Care precautions" subtitle="Checked conditions permanently remove any matching exercise. These are saved to the senior's profile.">
        <div className="grid sm:grid-cols-2 gap-4">
          {[["Joint & medical conditions", jointConditions], ["Limb differences", limbConditions]].map(([label, list]) => (
            <div key={label}>
              <div className="text-xs font-medium text-neutral-500 mb-2 uppercase tracking-wide">{label}</div>
              <div className="flex flex-col gap-2">
                {list.map((c) => (
                  <label key={c.id} className="flex items-center gap-2.5 text-sm text-neutral-700">
                    <input type="checkbox" checked={s.activeConditionIds.includes(c.id)} onChange={() => toggleCondition(c.id)} className="w-4 h-4 rounded border-neutral-400" />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
        {s.activeConditionIds.length > 0 && (
          <p className="text-xs text-neutral-500 mt-3 bg-neutral-50 border border-neutral-200 rounded-lg p-2.5">
            {poolPreview.total - poolPreview.safe} exercise(s) are hidden by these precautions. Once the plan is generated, a "Part 3 — Focus exercises" section lets you hand-pick from {poolPreview.focus} of them at or below this level's tier.
          </p>
        )}
      </SectionCard>

      <SectionCard title="3. Body-region ratio" subtitle="Share of the main-exercise block from Lower Body vs. Upper Body / Core.">
        <div className="flex items-center gap-4 flex-wrap">
          <input type="range" min="0" max="100" step="5" value={s.lowerPct}
            onChange={(e) => setSettings((p) => ({ ...p, lowerPct: Number(e.target.value) }))} className="flex-1 min-w-[160px]" />
          <div className="text-sm font-medium text-neutral-700">{s.lowerPct}% Lower · {100 - s.lowerPct}% Upper/Core</div>
        </div>
      </SectionCard>

      <SectionCard title="4. Session size & plan length">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <NumberField label="Warm-ups / day" value={s.warmupPerDay} min={0} max={12} onChange={(v) => setSettings((p) => ({ ...p, warmupPerDay: v }))} />
          <NumberField label="Main exercises / day" value={s.exercisesPerDay} min={2} max={24} onChange={(v) => setSettings((p) => ({ ...p, exercisesPerDay: v }))} />
          <NumberField label="Days in the cycle" value={s.days} min={1} max={7} onChange={(v) => setSettings((p) => ({ ...p, days: v }))} suffix="rotate & repeat" />
        </div>
      </SectionCard>

      <SectionCard title="5. Dosage" subtitle="Applied to every exercise on the plan.">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <NumberField label="Sets" value={s.sets} min={1} max={6} onChange={(v) => setSettings((p) => ({ ...p, sets: v }))} />
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-neutral-600">Reps</span>
            <input type="text" value={s.reps} onChange={(e) => setSettings((p) => ({ ...p, reps: e.target.value }))} className="px-2 py-2 text-sm w-28" />
          </label>
          <NumberField label="Hold time" value={s.hold} min={5} max={90} step={5} onChange={(v) => setSettings((p) => ({ ...p, hold: v }))} suffix="seconds" />
        </div>
      </SectionCard>

      <div className="flex items-center justify-end gap-3 flex-wrap">
        <p className="text-xs text-neutral-400 flex-1 min-w-[200px]">Generating saves a new plan for this senior. Earlier plans stay in their history.</p>
        <Button onClick={onGenerate} disabled={busy}>{busy ? "Generating…" : "Generate plan"}</Button>
      </div>
    </div>
  );
}

/* ---------------- plan view (was "Preview & Print") ---------------- */
// Formats a timestamp as "28 Oct 2026, 3:23 pm".
export function formatDateTime(d) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}

// plan.isSavedCopy → a saved plan (read-only record).
// Otherwise it's the working draft; plan.savedAt is set while the draft is
// identical to a saved copy, and cleared by any change.
export function PlanView({ plan, setPlan, exercises, senior, supervisorName, onRegenerate, onExport, onSave, onLogSession, readOnly, printRef, saving, savingCopy }) {
  const [openPicker, setOpenPicker] = useState(null);
  const settings = plan.settings;
  const wPool = useMemo(() => warmupPool(exercises, settings), [exercises, settings]);
  const mPool = useMemo(() => mainPool(exercises, settings), [exercises, settings]);
  const fPool = useMemo(() => excludedPool(exercises, settings), [exercises, settings]);
  const noteForFocus = (ex) => "Normally excluded: " + exclusionReasons(ex, settings.activeConditionIds).join(", ");

  const mutateDay = (dayIndex, section, updater) => {
    setPlan((prev) => ({
      ...prev,
      dayPlans: prev.dayPlans.map((d, i) => (i !== dayIndex ? d : { ...d, [section]: updater(d[section] || []) })),
    }));
  };
  const anyFocusUsed = settings.activeConditionIds.length > 0 || plan.dayPlans.some((d) => (d.focus || []).length > 0);
  const isSaved = !plan.isSavedCopy && !!plan.savedAt;
  const stampDate = plan.isSavedCopy || plan.savedAt ? plan.savedAt : null;
  const conditionLabels = CONDITIONS.filter((c) => settings.activeConditionIds.includes(c.id)).map((c) => c.label);

  const sectionProps = (i, section) => ({
    dayIndex: i, section, day: plan.dayPlans[i], settings, openPicker, setOpenPicker, readOnly,
    onRemove: (exId) => mutateDay(i, section, (list) => list.filter((e) => e.id !== exId)),
    onReplace: (exId, chosen) => { mutateDay(i, section, (list) => list.map((e) => (e.id === exId ? chosen : e))); setOpenPicker(null); },
    onAdd: (chosen) => { mutateDay(i, section, (list) => [chosen, ...list]); setOpenPicker(null); },
  });

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="no-print space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-sm">
              {isSaved
                ? <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft text-brand border border-brand/30 px-2.5 py-1 text-xs font-medium"><Check size={14} aria-hidden="true" />Saved · {formatDateTime(plan.savedAt)}</span>
                : <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 px-2.5 py-1 text-xs font-medium"><CircleDashed size={14} aria-hidden="true" />Draft — not saved</span>}
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={onRegenerate}><Shuffle size={15} aria-hidden="true" />Reshuffle</Button>
              <Button variant="outline" onClick={onExport}><Printer size={15} aria-hidden="true" />Print / PDF</Button>
              <Button onClick={onSave} disabled={isSaved || savingCopy || saving}>{savingCopy ? "Saving…" : isSaved ? <><Check size={15} aria-hidden="true" />Saved</> : <><Save size={15} aria-hidden="true" />Save plan</>}</Button>
            </div>
          </div>
          <p className="text-xs text-neutral-500">
            Swap, remove or add exercises — the working draft is kept automatically{saving ? " (updating…)" : ""}. "Reshuffle" redraws warm-up and main but keeps Focus picks.
            Only “Save plan” adds it to Saved plans, with today's date; printing doesn't save.
          </p>
        </div>
      )}
      {readOnly && (
        <div className="no-print flex justify-end"><Button onClick={onExport}><Printer size={15} aria-hidden="true" />Print / PDF</Button></div>
      )}

      {plan.warning && <div className="no-print rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-sm p-3">{plan.warning}</div>}

      <div ref={printRef} className="space-y-4">
        <div className="avoid-break rounded-3xl bg-panel p-4 sm:p-5 text-sm text-neutral-600">
          <div className="font-display text-xl font-bold text-brand mb-1">Ashiken exercise plan</div>
          <div className="flex flex-wrap gap-x-8 gap-y-1">
            <div><span className="text-neutral-400">Participant:</span> {senior.full_name}</div>
            <div><span className="text-neutral-400">Age:</span> {senior.age || "—"}</div>
            <div>{stampDate
              ? <><span className="text-neutral-400">Plan saved on:</span> {formatDate(stampDate)}</>
              : <span className="font-semibold text-amber-700">Draft — not saved</span>}</div>
            <div><span className="text-neutral-400">Level:</span> {settings.level}</div>
            <div><span className="text-neutral-400">Ratio:</span> {settings.lowerPct}% Lower / {100 - settings.lowerPct}% Upper-Core</div>
            {supervisorName && <div><span className="text-neutral-400">Care Coach:</span> {supervisorName}</div>}
            {conditionLabels.length > 0 && <div className="w-full"><span className="text-neutral-400">Precautions:</span> {conditionLabels.join(", ")}</div>}
            {senior.notes && <div className="w-full"><span className="text-neutral-400">Notes:</span> {senior.notes}</div>}
          </div>
        </div>

        {plan.dayPlans.map((day, i) => (
          <div key={i} className="print-page rounded-3xl bg-panel p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-brand">Day {i + 1}</h2>
              {onLogSession && <button onClick={() => onLogSession(i)} className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-brand bg-white border border-brand/40 rounded-lg px-3 py-1.5 hover:bg-brand-soft"><Check size={15} aria-hidden="true" />Log session</button>}
            </div>
            <DaySection title="Part 1 — Warm-up" color="#8A7A1E" list={day.warmup} pool={wPool}
              emptyLabel="No warm-up exercises available under current precautions." {...sectionProps(i, "warmup")} />
            <DaySection title="Part 2 — Main exercises" color="#0E7C89" list={day.main} pool={mPool}
              emptyLabel="No main exercises available under current precautions." {...sectionProps(i, "main")} />
            {anyFocusUsed && (
              <DaySection title="Part 3 — Focus exercises" subtitle="Hand-picked from exercises the precautions normally hide — never added automatically."
                color="#8A4B5E" list={day.focus || []} pool={fPool} noteFor={noteForFocus}
                emptyLabel={fPool.length === 0 ? "Nothing at this level's tier is hidden by the precautions." : "Nothing added yet — use “+ Add exercise” to hand-pick."}
                {...sectionProps(i, "focus")} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
