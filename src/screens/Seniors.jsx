import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api.js";
import { CONDITIONS, LEVELS, generatePlan } from "../lib/engine.js";
import { exportPlanPdf, useBackHandler } from "../lib/platform.js";
import { PlanBuilder, PlanView, DEFAULT_PLAN_SETTINGS, formatDateTime } from "../components/planner.jsx";
import { ArrowLeft, Check, Plus, Save } from "lucide-react";
import { Button, ErrorBox, Field, inputCls, Notice, PageTitle, ScoreTile, SectionCard, Spinner, Tabs, STATUS, activityStatus, ACTIVITY_GOOD, formatDate } from "../components/ui.jsx";

const GENERAL_USERS = "__general_users"; // admin filter value

/* ======================= list ======================= */
export function SeniorsList({ me, isAdmin, supervisors, onOpen, onAdd, filterSupervisor, setFilterSupervisor }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => { api.listSeniors().then(setRows).catch(setError); }, []);

  const filtered = useMemo(() => (rows || []).filter((r) => {
    if (!showArchived && r.archived) return false;
    if (query && !r.full_name.toLowerCase().includes(query.toLowerCase())) return false;
    if (isAdmin && filterSupervisor) {
      if (filterSupervisor === "unassigned") return !r.supervisor_id;
      if (filterSupervisor === GENERAL_USERS) return r.owner_role === "user";
      return r.supervisor_id === filterSupervisor;
    }
    return true;
  }), [rows, query, showArchived, filterSupervisor, isAdmin]);

  return (
    <div className="space-y-4">
      <PageTitle kicker={isAdmin ? "Everyone in the programme" : "Looking after"} title={isAdmin ? "Seniors & users" : "My seniors"}
        subtitle={rows ? filtered.length + " shown" : ""}
        right={<Button onClick={onAdd}><Plus size={15} aria-hidden="true" />Add senior</Button>} />
      <div className="flex gap-2 flex-wrap">
        <input placeholder="Search by name…" value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2.5 text-sm" />
        {isAdmin && (
          <select value={filterSupervisor || ""} onChange={(e) => setFilterSupervisor(e.target.value || null)} className="px-3 py-2.5 text-sm">
            <option value="">Everyone</option>
            <option value={GENERAL_USERS}>General users (self-registered)</option>
            <option value="unassigned">Unassigned</option>
            {supervisors.map((s) => <option key={s.id} value={s.id}>Care Coach: {s.full_name || s.email}</option>)}
          </select>
        )}
        <label className="flex items-center gap-2 text-sm text-neutral-600 px-1">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived
        </label>
      </div>
      <ErrorBox error={error} />
      {!rows && !error && <Spinner />}
      {rows && filtered.length === 0 && (
        <Notice tone="stone">{rows.length === 0 ? (isAdmin ? "No seniors yet." : "No seniors assigned to you yet. Add one, or ask your admin to assign them.") : "No one matches these filters."}</Notice>
      )}
      <div className="grid sm:grid-cols-2 gap-2">
        {filtered.map((r) => (
          <button key={r.id} onClick={() => onOpen(r.id)} className="text-left rounded-2xl bg-panel p-3.5 hover:bg-brand-soft transition">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium text-neutral-800 truncate">{r.full_name}{r.archived && <span className="text-xs text-neutral-400"> · archived</span>}</div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {[r.age && r.age + " yrs", r.gender, r.level].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="flex flex-col items-center flex-shrink-0 w-16">
                <div className={"w-11 h-11 rounded-full flex items-center justify-center text-lg font-bold " + STATUS[activityStatus(r.sessions_30d)].circle}>{r.sessions_30d}</div>
                <div className="text-[9px] font-bold uppercase tracking-wide text-neutral-500 leading-tight text-center mt-1">sessions<br />last 30 days</div>
              </div>
            </div>
            <div className="text-xs text-neutral-500 mt-2 flex justify-between gap-2">
              <span>Last session: {r.last_session ? formatDate(r.last_session) : "none yet"}</span>
              {isAdmin && (r.owner_role === "user"
                ? <span className="truncate text-sky-700">General user</span>
                : <span className="truncate">{r.supervisor_name || <span className="text-amber-700">Unassigned</span>}</span>)}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ======================= profile form ======================= */
const EMPTY_SENIOR = { full_name: "", age: "", gender: "", phone: "", address: "", emergency_contact: "", level: "Beginner", condition_ids: [], notes: "", consent_given: false, supervisor_id: null };

// selfMode: a general user filling in their OWN profile.
// ownerIsUser: (admin view) this record belongs to a general user, so it isn't assigned to a Care Coach.
export function SeniorForm({ initial, isAdmin, supervisors, me, onSaved, onCancel, selfMode, ownerIsUser }) {
  const [f, setF] = useState(() => ({ ...EMPTY_SENIOR, supervisor_id: isAdmin ? null : me.id,
    ...(selfMode && !initial ? { full_name: me.full_name || "", phone: me.phone || "" } : {}), ...(initial || {}) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toggleCond = (id) => setF((p) => ({ ...p, condition_ids: p.condition_ids.includes(id) ? p.condition_ids.filter((c) => c !== id) : [...p.condition_ids, id] }));

  const save = async () => {
    setBusy(true); setError(null);
    try {
      if (!f.full_name.trim()) throw new Error("Name is required.");
      if (!initial && !f.consent_given) throw new Error(selfMode ? "Please tick the consent box to continue." : "Please record consent before saving a new senior's details.");
      const payload = {
        full_name: f.full_name.trim(), age: f.age === "" || f.age == null ? null : Number(f.age), gender: f.gender || null,
        phone: f.phone || null, address: f.address || null, emergency_contact: f.emergency_contact || null,
        level: f.level, condition_ids: f.condition_ids, notes: f.notes || null, consent_given: !!f.consent_given,
      };
      if (isAdmin && !ownerIsUser) payload.supervisor_id = f.supervisor_id || null;
      const saved = initial ? await api.updateSenior(initial.id, payload) : await api.createSenior(payload);
      onSaved(saved);
    } catch (err) { setError(err); }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <SectionCard title="Personal details">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Full name *"><input className={inputCls} value={f.full_name} onChange={set("full_name")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age"><input className={inputCls} inputMode="numeric" value={f.age ?? ""} onChange={set("age")} /></Field>
            <Field label="Gender">
              <select className={inputCls} value={f.gender || ""} onChange={set("gender")}>
                <option value="">—</option><option>Female</option><option>Male</option><option>Other</option>
              </select>
            </Field>
          </div>
          <Field label="Phone"><input className={inputCls} inputMode="tel" value={f.phone || ""} onChange={set("phone")} /></Field>
          <Field label="Emergency contact" hint="Name and phone of a family member / neighbour"><input className={inputCls} value={f.emergency_contact || ""} onChange={set("emergency_contact")} /></Field>
          <div className="sm:col-span-2"><Field label="Address / locality"><input className={inputCls} value={f.address || ""} onChange={set("address")} /></Field></div>
        </div>
      </SectionCard>

      <SectionCard title="Exercise level & care precautions" subtitle="Used as the starting point for every plan built for this senior.">
        <div className="grid grid-cols-3 gap-2 mb-4">
          {LEVELS.map((l) => (
            <button key={l} type="button" onClick={() => setF({ ...f, level: l })}
              className={"rounded-xl border px-3 py-2 text-sm " + (f.level === l ? "border-brand bg-brand-soft text-brand font-medium" : "border-neutral-300 text-neutral-600")}>{l}</button>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
          {CONDITIONS.map((c) => (
            <label key={c.id} className="flex items-center gap-2.5 text-sm text-neutral-700">
              <input type="checkbox" className="w-4 h-4" checked={f.condition_ids.includes(c.id)} onChange={() => toggleCond(c.id)} />{c.label}
            </label>
          ))}
        </div>
        <div className="mt-4"><Field label="Notes"><textarea rows={3} className={inputCls} value={f.notes || ""} onChange={set("notes")} /></Field></div>
      </SectionCard>

      {isAdmin && ownerIsUser && (
        <Notice tone="stone">This is a general user's own profile — they manage it themselves, so it isn't assigned to a Care Coach.</Notice>
      )}
      {isAdmin && !ownerIsUser && (
        <SectionCard title="Assigned Care Coach">
          <select className={inputCls} value={f.supervisor_id || ""} onChange={(e) => setF({ ...f, supervisor_id: e.target.value || null })}>
            <option value="">Unassigned</option>
            {supervisors.map((s) => <option key={s.id} value={s.id}>{s.full_name || s.email}{s.role === "admin" ? " (admin)" : ""}</option>)}
          </select>
        </SectionCard>
      )}

      <SectionCard>
        <label className="flex items-start gap-3 text-sm text-neutral-700">
          <input type="checkbox" className="w-5 h-5 mt-0.5 flex-shrink-0" checked={!!f.consent_given} onChange={set("consent_given")} />
          <span>
            {selfMode ? (
              <><span className="font-medium">I agree</span> to my details, health precautions and exercise records being stored by the Ashiken programme and seen by its admins, only to provide and improve my exercise plans. I can delete my account and all my data at any time from Account → Delete my account.</>
            ) : (<>
            <span className="font-medium">Consent recorded.</span> The senior (or their guardian) has been told that their details, health precautions and exercise records will be stored by the Ashiken programme, seen by their Care Coach and programme admins, and used only to plan and monitor their care — and that they can ask for the data to be deleted at any time.
          </>)}
          </span>
        </label>
        {initial && initial.consent_at && <p className="text-xs text-neutral-400 mt-2 ml-8">Recorded {formatDate(initial.consent_at)}</p>}
      </SectionCard>

      <ErrorBox error={error} onClose={() => setError(null)} />
      <div className="flex justify-end gap-2">
        {!(selfMode && !initial) && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : selfMode ? "Save & continue" : "Add senior"}</Button>
      </div>
    </div>
  );
}

/* ======================= detail ======================= */
const COMPLETION_LABEL = { full: "Completed", partial: "Partly done", missed: "Missed" };

function LogSessionForm({ dayIndex, days, onSave, onCancel }) {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const [f, setF] = useState({ day_index: dayIndex ?? 0, session_date: local, completion: "full", pain_score: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <div className="fixed inset-0 z-30 bg-black/30 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onCancel}>
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold text-neutral-800 text-lg">Log a session</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Plan day">
            <select className={inputCls} value={f.day_index} onChange={(e) => setF({ ...f, day_index: Number(e.target.value) })}>
              {Array.from({ length: days }, (_, i) => <option key={i} value={i}>Day {i + 1}</option>)}
            </select>
          </Field>
          <Field label="Date"><input type="date" className={inputCls} value={f.session_date} onChange={(e) => setF({ ...f, session_date: e.target.value })} /></Field>
        </div>
        <Field label="How did it go?">
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(COMPLETION_LABEL).map(([k, v]) => (
              <button key={k} type="button" onClick={() => setF({ ...f, completion: k })}
                className={"rounded-lg border px-2 py-2 text-sm " + (f.completion === k ? "border-brand bg-brand-soft text-brand font-medium" : "border-neutral-300 text-neutral-600")}>{v}</button>
            ))}
          </div>
        </Field>
        <Field label="Pain / discomfort reported (0 = none, 10 = worst)">
          <div className="flex flex-wrap gap-1">
            {[...Array(11).keys()].map((n) => (
              <button key={n} type="button" onClick={() => setF({ ...f, pain_score: f.pain_score === n ? "" : n })}
                className={"w-8 h-8 rounded-md border text-sm " + (f.pain_score === n ? (n >= 5 ? "bg-red-600 text-white border-red-600" : "bg-brand text-white border-brand") : "border-neutral-300 text-neutral-600")}>{n}</button>
            ))}
          </div>
        </Field>
        <Field label="Notes"><textarea rows={2} className={inputCls} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Anything skipped, any discomfort, mood…" /></Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button disabled={busy} onClick={async () => {
            setBusy(true); setError(null);
            try { await onSave({ ...f, pain_score: f.pain_score === "" ? null : f.pain_score, notes: f.notes || null }); }
            catch (err) { setError(err); setBusy(false); }
          }}>{busy ? "Saving…" : "Save session"}</Button>
        </div>
      </div>
    </div>
  );
}

function SavePlanDialog({ onSave, onCancel }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <div className="no-print fixed inset-0 z-30 bg-black/30 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onCancel}>
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold text-neutral-800 text-lg">Save this plan</h2>
        <p className="text-sm text-neutral-600">A copy of the plan exactly as it is now is added to <span className="font-medium">Saved plans</span> with today's date and your name. Later changes to the draft won't alter it.</p>
        <Field label="Note (optional)" hint="e.g. “After knee review” or “Started walking practice”">
          <input className={inputCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} autoFocus />
        </Field>
        <ErrorBox error={error} />
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button disabled={busy} onClick={async () => {
            setBusy(true); setError(null);
            try { await onSave(note.trim()); } catch (err) { setError(err); setBusy(false); }
          }}>{busy ? "Saving…" : <><Save size={15} aria-hidden="true" />Save plan</>}</Button>
        </div>
      </div>
    </div>
  );
}

// selfMode: a general user looking at their own profile (their home screen).
//
// Plans: "plan" is the WORKING DRAFT (one per person, kept automatically and
// replaced by Generate / Reshuffle). Only "Save plan" creates a permanent,
// date-stamped copy in Saved plans. Printing never saves anything.
export function SeniorDetail({ seniorId, me, isAdmin, supervisors, people = [], exercises, onBack, onDeleted, selfMode }) {
  const [tab, setTab] = useState("plan");
  const [senior, setSenior] = useState(null);
  const [plan, setPlanState] = useState(undefined); // undefined = loading, null = none
  const [sessions, setSessions] = useState([]);
  const [savedList, setSavedList] = useState([]);
  const [viewingSaved, setViewingSaved] = useState(null); // a full saved plan being looked at
  const [openingId, setOpeningId] = useState(null);
  const [saveDialog, setSaveDialog] = useState(false);
  const [builderSettings, setBuilderSettings] = useState(null);
  const [logDay, setLogDay] = useState(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const printRef = useRef(null);
  const dirty = useRef(false);

  // Android back button closes these before leaving the screen.
  useBackHandler(!!viewingSaved, () => setViewingSaved(null));
  useBackHandler(saveDialog, () => setSaveDialog(false));
  useBackHandler(logDay !== null, () => setLogDay(null));

  const reload = async () => {
    try {
      const [s, p, ss, sv] = await Promise.all([api.getSenior(seniorId), api.getCurrentPlan(seniorId), api.listSessions(seniorId), api.listSavedPlans(seniorId)]);
      setSenior(s); setPlanState(p); setSessions(ss); setSavedList(sv);
      setBuilderSettings({ ...DEFAULT_PLAN_SETTINGS, ...(p ? p.settings : {}), level: s.level, activeConditionIds: s.condition_ids || [] });
      if (!p) setTab("build");
    } catch (err) { setError(err); }
  };
  useEffect(() => { reload(); }, [seniorId]);

  // Any change to the draft (swap/remove/add, reshuffle) makes it "not saved".
  // The draft itself is kept in the database shortly after changes stop.
  const setPlan = (updater, { edited = true } = {}) => {
    dirty.current = true;
    setPlanState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      return { ...next, savedAsId: null, savedAt: null, edited };
    });
  };
  useEffect(() => {
    if (!dirty.current || !plan) return;
    setSaving(true);
    const t = setTimeout(async () => {
      try { await api.updatePlan(plan); dirty.current = false; } catch (err) { setError(err); }
      setSaving(false);
    }, 700);
    return () => clearTimeout(t);
  }, [plan]);

  if (error && !senior) return <div className="space-y-4"><PageTitle title="Senior" onBack={onBack} /><ErrorBox error={error} /></div>;
  if (!senior || plan === undefined) return <Spinner />;

  const owner = people.find((p) => p.id === senior.supervisor_id) || supervisors.find((s) => s.id === senior.supervisor_id) || (senior.supervisor_id === me.id ? me : null);
  const ownerIsUser = selfMode || (owner && owner.role === "user");
  // general users' own records have no Care Coach to show
  const supervisorName = ownerIsUser ? null : (owner || {}).full_name;

  // Before replacing the draft: warn only if it was hand-edited and not saved.
  const okToReplaceDraft = () => {
    if (!plan || plan.savedAt || !plan.edited) return true;
    return window.confirm("The current plan has changes that haven't been saved.\n\nReplace it anyway? (Press Cancel, then “Save plan”, to keep a copy first.)");
  };

  // Write a new draft over the old one (or create the first draft).
  const replaceDraft = async (draft) => {
    const stored = plan ? await api.updatePlan({ ...draft, id: plan.id }) : await api.createPlan(seniorId, draft, draft.settings);
    dirty.current = false;
    setPlanState(stored);
    return stored;
  };

  const handleGenerate = async () => {
    if (!okToReplaceDraft()) return;
    setBusy(true); setError(null);
    try {
      const generated = generatePlan(exercises, builderSettings);
      await replaceDraft({ ...generated, settings: builderSettings, savedAsId: null, savedAt: null, edited: false });
      if (senior.level !== builderSettings.level || JSON.stringify([...(senior.condition_ids || [])].sort()) !== JSON.stringify([...builderSettings.activeConditionIds].sort())) {
        setSenior(await api.updateSenior(seniorId, { level: builderSettings.level, condition_ids: builderSettings.activeConditionIds }));
      }
      setTab("plan");
    } catch (err) { setError(err); }
    setBusy(false);
  };

  const handleReshuffle = () => {
    if (!okToReplaceDraft()) return;
    const result = generatePlan(exercises, plan.settings);
    setPlan((prev) => ({
      ...prev, ...result,
      dayPlans: result.dayPlans.map((d, i) => ({ ...d, focus: (prev.dayPlans[i] && prev.dayPlans[i].focus) || [] })),
    }), { edited: false });
  };

  const handleSave = async (note) => {
    const copy = await api.savePlan(seniorId, plan, note);
    dirty.current = true; // remember on the draft that it matches this saved copy
    setPlanState((p) => ({ ...p, savedAsId: copy.id, savedAt: copy.savedAt, edited: false }));
    setSavedList((l) => [{ id: copy.id, savedAt: copy.savedAt, savedByName: copy.savedByName, note: copy.note, settings: copy.settings }, ...l]);
    setSaveDialog(false);
  };

  const handleExport = async (shown) => {
    const tag = shown.isSavedCopy || shown.savedAt ? "saved " + String(shown.savedAt).slice(0, 10) : "DRAFT";
    try { await exportPlanPdf(printRef.current, `Plan - ${senior.full_name} - ${tag}.pdf`); }
    catch (err) { setError(err); }
  };

  const openSaved = async (id) => {
    setOpeningId(id); setError(null);
    try { setViewingSaved(await api.getSavedPlan(id)); } catch (err) { setError(err); }
    setOpeningId(null);
  };

  const useAsStartingPoint = async () => {
    if (!okToReplaceDraft()) return;
    setBusy(true); setError(null);
    try {
      const { id, seniorId: _s, sourcePlanId, note, savedByName, isSavedCopy, savedAt, dayPlans, settings, ...meta } = viewingSaved;
      // identical to that saved copy until someone changes it
      await replaceDraft({ ...meta, dayPlans, settings, savedAsId: id, savedAt, edited: false });
      setBuilderSettings((b) => ({ ...b, ...settings }));
      setViewingSaved(null); setTab("plan");
    } catch (err) { setError(err); }
    setBusy(false);
  };

  const removeSaved = async () => {
    if (!window.confirm(`Permanently delete the plan saved on ${formatDateTime(viewingSaved.savedAt)}? This cannot be undone.`)) return;
    try {
      await api.deleteSavedPlan(viewingSaved.id);
      setSavedList((l) => l.filter((x) => x.id !== viewingSaved.id));
      if (plan && plan.savedAsId === viewingSaved.id) setPlanState((p) => ({ ...p, savedAsId: null, savedAt: null }));
      setViewingSaved(null);
    } catch (err) { setError(err); }
  };

  const done = sessions.filter((s) => s.completion !== "missed");

  return (
    <div className="space-y-4">
      <PageTitle kicker={selfMode ? "Your path to good health" : "Exercise plan for"} title={selfMode ? "My exercise plan" : senior.full_name} onBack={selfMode ? null : onBack}
        subtitle={[selfMode ? senior.full_name : senior.age && senior.age + " yrs", senior.level,
          supervisorName && "Care Coach: " + supervisorName, !selfMode && ownerIsUser && "General user (self-registered)"].filter(Boolean).join(" · ")} />
      <Tabs value={tab} onChange={(t) => { setTab(t); setViewingSaved(null); }} tabs={[
        { id: "plan", label: "Current plan" }, { id: "build", label: plan ? "New plan" : "Build plan" },
        { id: "saved", label: "Saved plans (" + savedList.length + ")" },
        { id: "sessions", label: "Sessions (" + done.length + ")" }, { id: "profile", label: "Profile" },
      ]} />
      <ErrorBox error={error} onClose={() => setError(null)} />

      {tab === "plan" && (
        !plan ? <Notice tone="stone">No plan yet — open “Build plan” to create one.</Notice> : (
          <PlanView plan={plan} setPlan={setPlan} exercises={exercises} senior={senior} supervisorName={supervisorName}
            printRef={printRef} saving={saving}
            onRegenerate={handleReshuffle} onExport={() => handleExport(plan)} onSave={() => setSaveDialog(true)}
            onLogSession={(i) => setLogDay(i)} />
        )
      )}

      {tab === "build" && builderSettings && (
        <>
          {plan && <Notice tone="stone">Generating replaces the current draft plan. Plans in “Saved plans” are never changed.</Notice>}
          <PlanBuilder exercises={exercises} settings={builderSettings} setSettings={setBuilderSettings} onGenerate={handleGenerate} busy={busy} />
        </>
      )}

      {tab === "saved" && !viewingSaved && (
        <div className="space-y-2">
          {savedList.length === 0 && (
            <Notice tone="stone">No saved plans yet. Open “Current plan” and press “Save plan” to keep a dated copy here — for example each time you hand a new plan to {selfMode ? "yourself" : "the senior"}.</Notice>
          )}
          {savedList.map((sp, i) => (
            <button key={sp.id} onClick={() => openSaved(sp.id)} disabled={!!openingId}
              className="w-full text-left rounded-2xl bg-panel p-3.5 hover:bg-brand-soft transition flex justify-between gap-3 items-center">
              <div className="min-w-0">
                <div className="text-sm font-medium text-neutral-800">
                  {formatDateTime(sp.savedAt)}
                  {i === 0 && <span className="ml-2 text-[11px] font-medium text-brand bg-brand-soft rounded-full px-2 py-0.5">latest</span>}
                  {plan && plan.savedAsId === sp.id && <span className="ml-2 text-[11px] text-neutral-500">· same as current plan</span>}
                </div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {[sp.settings && sp.settings.level, sp.settings && sp.settings.days && sp.settings.days + " days", sp.savedByName && "saved by " + sp.savedByName].filter(Boolean).join(" · ")}
                </div>
                {sp.note && <div className="text-sm text-neutral-600 mt-1 truncate">“{sp.note}”</div>}
              </div>
              <span className="text-sm text-brand flex-shrink-0">{openingId === sp.id ? "Opening…" : "Open ›"}</span>
            </button>
          ))}
        </div>
      )}

      {tab === "saved" && viewingSaved && (
        <>
          <div className="no-print rounded-2xl bg-panel p-3 space-y-2">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <button onClick={() => setViewingSaved(null)} className="inline-flex items-center gap-1 text-sm text-brand font-medium"><ArrowLeft size={15} aria-hidden="true" />All saved plans</button>
                <div className="text-sm text-neutral-700 mt-1">Saved on <span className="font-medium">{formatDateTime(viewingSaved.savedAt)}</span>{viewingSaved.savedByName && <> by {viewingSaved.savedByName}</>}</div>
                {viewingSaved.note && <div className="text-sm text-neutral-600">“{viewingSaved.note}”</div>}
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" disabled={busy} onClick={useAsStartingPoint}>Use as starting point</Button>
                {isAdmin && <Button variant="danger" onClick={removeSaved}>Delete</Button>}
              </div>
            </div>
            <p className="text-xs text-neutral-500">Saved plans are a record and can't be changed. “Use as starting point” copies this one into the current plan so you can adjust it and save it again as a new entry.</p>
          </div>
          <PlanView plan={viewingSaved} setPlan={() => {}} exercises={exercises} senior={senior} supervisorName={supervisorName}
            readOnly printRef={printRef} onExport={() => handleExport(viewingSaved)} />
        </>
      )}

      {tab === "sessions" && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(() => {
              const last30 = done.filter((s) => (Date.now() - new Date(s.session_date)) / 864e5 <= 30).length;
              const missed = sessions.length - done.length;
              return <>
                <ScoreTile value={done.length} label="Sessions done" statusLabel="" />
                <ScoreTile value={last30} label="Last 30 days" status={activityStatus(last30)} progress={last30 / ACTIVITY_GOOD} />
                <ScoreTile value={missed} label="Missed" status={missed > 0 ? "low" : "good"} statusLabel={missed > 0 ? "Follow up" : "None missed"} />
              </>;
            })()}
          </div>
          {plan && <div className="flex justify-end"><Button onClick={() => setLogDay(0)}><Plus size={15} aria-hidden="true" />Log session</Button></div>}
          {sessions.length === 0 && <Notice tone="stone">No sessions logged yet. Use “Log session” on a plan day after each visit.</Notice>}
          {sessions.map((s) => (
            <div key={s.id} className="rounded-2xl bg-panel p-3 flex justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-neutral-800">{formatDate(s.session_date)} · Day {s.day_index + 1}</div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  <span className={s.completion === "missed" ? "text-red-700" : s.completion === "partial" ? "text-amber-700" : "text-brand"}>{COMPLETION_LABEL[s.completion]}</span>
                  {s.pain_score != null && <> · pain {s.pain_score}/10</>}
                </div>
                {s.notes && <div className="text-sm text-neutral-600 mt-1">{s.notes}</div>}
              </div>
              <button className="text-xs text-neutral-400 hover:text-red-600 self-start" onClick={async () => {
                if (!window.confirm("Delete this session record?")) return;
                await api.deleteSession(s.id); setSessions((p) => p.filter((x) => x.id !== s.id));
              }}>Delete</button>
            </div>
          ))}
        </div>
      )}

      {tab === "profile" && (
        <>
          <SeniorForm key={senior.updated_at} initial={senior} isAdmin={isAdmin} supervisors={supervisors} me={me} selfMode={selfMode} ownerIsUser={ownerIsUser}
            onSaved={(s) => { setSenior(s); setBuilderSettings((b) => ({ ...b, level: s.level, activeConditionIds: s.condition_ids })); setTab("plan"); }}
            onCancel={() => setTab("plan")} />
          {selfMode ? (
            <p className="text-xs text-neutral-500">To delete your profile and all your data, go to Account → Delete my account.</p>
          ) : (
          <SectionCard title="Archive or delete">
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={async () => setSenior(await api.updateSenior(senior.id, { archived: !senior.archived }))}>
                {senior.archived ? "Un-archive" : "Archive (stopped the programme)"}
              </Button>
              {isAdmin && (
                <Button variant="danger" onClick={async () => {
                  if (!window.confirm(`Permanently delete ${senior.full_name} and all their plans and session records? This cannot be undone.`)) return;
                  try { await api.deleteSenior(senior.id); onDeleted(); } catch (err) { setError(err); }
                }}>Delete permanently</Button>
              )}
            </div>
            {!isAdmin && <p className="text-xs text-neutral-500 mt-2">If a senior asks for their data to be deleted, ask your admin — only admins can delete records.</p>}
          </SectionCard>
          )}
        </>
      )}

      {saveDialog && plan && <SavePlanDialog onSave={handleSave} onCancel={() => setSaveDialog(false)} />}

      {logDay !== null && plan && (
        <LogSessionForm dayIndex={logDay} days={plan.dayPlans.length} onCancel={() => setLogDay(null)}
          onSave={async (f) => {
            const s = await api.createSession({ ...f, senior_id: seniorId, plan_id: plan.id });
            setSessions((p) => [s, ...p].sort((a, b) => b.session_date.localeCompare(a.session_date)));
            setLogDay(null);
          }} />
      )}
    </div>
  );
}
