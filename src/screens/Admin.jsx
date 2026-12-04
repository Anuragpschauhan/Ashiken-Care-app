import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api.js";
import { CONDITIONS } from "../lib/engine.js";
import { saveTextFile, toCSV } from "../lib/platform.js";
import { Download } from "lucide-react";
import { Button, ErrorBox, Field, inputCls, Notice, PageTitle, ScoreTile, SectionCard, Spinner, Tabs, formatDate, roleLabel } from "../components/ui.jsx";

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "";

/* ======================= Accounts (admin) =======================
   Two lists: Care Coaches (+ admins), who need approval, and general users,
   who sign up and start straight away. */
export function TeamScreen({ me, profiles, reloadProfiles, onOpenSupervisor, onOpenSenior }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [view, setView] = useState("coaches");
  useEffect(() => { api.listSeniors().then(setOverview).catch(setError); }, []);

  const stats = useMemo(() => {
    const m = {};
    (overview || []).filter((r) => !r.archived).forEach((r) => {
      const k = r.supervisor_id || "none";
      m[k] = m[k] || { seniors: 0, sessions30: 0, lastSession: null, recordIds: [] };
      m[k].seniors++; m[k].sessions30 += Number(r.sessions_30d) || 0;
      m[k].recordIds.push(r.id);
      if (r.last_session && (!m[k].lastSession || r.last_session > m[k].lastSession)) m[k].lastSession = r.last_session;
    });
    return m;
  }, [overview]);

  const update = async (p, patch) => {
    setBusyId(p.id); setError(null);
    try { await api.updateProfile(p.id, patch); await reloadProfiles(); } catch (err) { setError(err); }
    setBusyId(null);
  };

  const staff = profiles.filter((p) => p.role !== "user");
  const generalUsers = profiles.filter((p) => p.role === "user");
  const pending = staff.filter((p) => p.status === "pending");
  const others = staff.filter((p) => p.status !== "pending");

  const StatusChip = ({ p }) => (
    <span className={"px-1.5 py-0.5 rounded " + (p.status === "active" ? "bg-green-50 text-green-700" : p.status === "pending" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-700")}>{p.status}</span>
  );

  const StaffCard = ({ p }) => {
    const st = stats[p.id] || { seniors: 0, sessions30: 0 };
    return (
      <div className="rounded-2xl bg-panel p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-medium text-neutral-800">{p.full_name || "(no name)"} {p.id === me.id && <span className="text-xs text-neutral-400">· you</span>}</div>
            <div className="text-xs text-neutral-500 truncate">{p.email}{p.phone ? " · " + p.phone : ""}</div>
            <div className="text-xs mt-1 flex gap-2 flex-wrap">
              <span className={"px-1.5 py-0.5 rounded " + (p.role === "admin" ? "bg-purple-50 text-purple-700" : "bg-neutral-100 text-neutral-600")}>{roleLabel(p.role)}</span>
              <StatusChip p={p} />
            </div>
          </div>
          {p.status === "active" && (
            <button onClick={() => onOpenSupervisor(p.id)} className="text-right flex-shrink-0">
              <div className="text-sm font-semibold text-brand">{overview ? st.seniors : "…"} seniors</div>
              <div className="text-[11px] text-neutral-400">{overview ? st.sessions30 : "…"} sessions / 30d</div>
            </button>
          )}
        </div>
        {p.id !== me.id && (
          <div className="flex gap-2 mt-3 flex-wrap">
            {p.status === "pending" && <Button disabled={busyId === p.id} onClick={() => update(p, { status: "active", approved_at: new Date().toISOString(), approved_by: me.id })}>Approve</Button>}
            {p.status === "active" && <Button variant="danger" disabled={busyId === p.id} onClick={() => window.confirm(`Turn off access for ${p.full_name || p.email}? Their seniors stay assigned to them until you reassign them.`) && update(p, { status: "disabled" })}>Disable</Button>}
            {p.status === "disabled" && <Button variant="outline" disabled={busyId === p.id} onClick={() => update(p, { status: "active" })}>Re-enable</Button>}
            {p.status !== "pending" && (
              <Button variant="ghost" disabled={busyId === p.id} onClick={() => window.confirm(p.role === "admin" ? "Make this person a Care Coach (they will lose access to everyone else's seniors)?" : "Make this person an admin? Admins can see and change ALL data.") && update(p, { role: p.role === "admin" ? "supervisor" : "admin" })}>
                {p.role === "admin" ? "Make Care Coach" : "Make admin"}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  };

  const UserCard = ({ p }) => {
    const st = stats[p.id] || { seniors: 0, sessions30: 0, lastSession: null, recordIds: [] };
    return (
      <div className="rounded-2xl bg-panel p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-medium text-neutral-800">{p.full_name || "(no name)"}</div>
            <div className="text-xs text-neutral-500 truncate">{p.email}{p.phone ? " · " + p.phone : ""}</div>
            <div className="text-xs mt-1 flex gap-2 flex-wrap items-center">
              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700">General user</span>
              <StatusChip p={p} />
              <span className="text-neutral-400">joined {formatDate(p.created_at)}</span>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="text-sm font-semibold text-brand">{overview ? st.sessions30 : "…"}</div>
            <div className="text-[11px] text-neutral-400 leading-tight">sessions<br />last 30 days</div>
          </div>
        </div>
        <div className="text-xs text-neutral-500 mt-2">
          {!overview ? "…" : st.recordIds.length === 0 ? "Hasn't set up their profile yet." : "Last session: " + (st.lastSession ? formatDate(st.lastSession) : "none yet")}
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          {st.recordIds[0] && <Button variant="outline" onClick={() => onOpenSenior(st.recordIds[0])}>Open profile & plan</Button>}
          {p.status === "active" && <Button variant="danger" disabled={busyId === p.id} onClick={() => window.confirm(`Turn off access for ${p.full_name || p.email}?`) && update(p, { status: "disabled" })}>Disable</Button>}
          {p.status === "disabled" && <Button variant="outline" disabled={busyId === p.id} onClick={() => update(p, { status: "active" })}>Re-enable</Button>}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <PageTitle kicker="Coaches & members" title="Accounts" subtitle="Everyone who has signed up to the app." />
      <Tabs value={view} onChange={setView} tabs={[
        { id: "coaches", label: "Care Coaches & admins (" + staff.length + ")" + (pending.length ? " · " + pending.length + " waiting" : "") },
        { id: "users", label: "General users (" + generalUsers.length + ")" },
      ]} />
      <ErrorBox error={error} onClose={() => setError(null)} />

      {view === "coaches" && (
        <>
          {stats.none && stats.none.seniors > 0 && (
            <Notice>{stats.none.seniors} senior(s) are unassigned — open them from <b>Seniors</b> → filter “Unassigned” → Profile to assign a Care Coach.</Notice>
          )}
          {pending.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-amber-700 uppercase tracking-wide">Waiting for approval ({pending.length})</h2>
              <div className="grid sm:grid-cols-2 gap-2">{pending.map((p) => <StaffCard key={p.id} p={p} />)}</div>
            </div>
          )}
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-neutral-600 uppercase tracking-wide">Care Coaches & admins ({others.length})</h2>
            <div className="grid sm:grid-cols-2 gap-2">{others.map((p) => <StaffCard key={p.id} p={p} />)}</div>
          </div>
        </>
      )}

      {view === "users" && (
        <>
          <p className="text-sm text-neutral-500">General users signed up themselves and use the app for their own exercise plan. They don't need approval, and only they and admins can see their data.</p>
          {generalUsers.length === 0 && <Notice tone="stone">No general users have signed up yet.</Notice>}
          <div className="grid sm:grid-cols-2 gap-2">{generalUsers.map((p) => <UserCard key={p.id} p={p} />)}</div>
        </>
      )}
    </div>
  );
}

/* ======================= Reports & export (admin) ======================= */
export function ReportsScreen({ profiles }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.listSeniors().then(setOverview).catch(setError); }, []);

  const bySupervisor = useMemo(() => {
    if (!overview) return [];
    const rows = {};
    overview.filter((r) => !r.archived).forEach((r) => {
      // every general user's own record is grouped into one "General users" row
      const isUser = r.owner_role === "user";
      const k = isUser ? "general-users" : r.supervisor_id || "none";
      rows[k] = rows[k] || { name: isUser ? "General users (self-registered)" : r.supervisor_name || "Unassigned", isUser, seniors: 0, active30: 0, sessions30: 0, total: 0, noPlan: 0, saved: 0, noSaved: 0 };
      const x = rows[k];
      x.seniors++; x.total += Number(r.sessions_done) || 0; x.sessions30 += Number(r.sessions_30d) || 0;
      if (Number(r.sessions_30d) > 0) x.active30++;
      if (!Number(r.plans_count)) x.noPlan++;
      x.saved += Number(r.saved_plans_count) || 0;
      if (!Number(r.saved_plans_count)) x.noSaved++;
    });
    return Object.values(rows).sort((a, b) => (a.isUser - b.isUser) || b.seniors - a.seniors);
  }, [overview]);

  const totals = bySupervisor.reduce((t, r) => ({ seniors: t.seniors + r.seniors, active30: t.active30 + r.active30, sessions30: t.sessions30 + r.sessions30 }), { seniors: 0, active30: 0, sessions30: 0 });

  const download = async () => {
    setBusy(true); setError(null);
    try {
      const { seniors, sessions, profiles: profs, plans, savedPlans } = await api.exportAll();
      const pName = Object.fromEntries(profs.map((p) => [p.id, p.full_name || p.email]));
      const pRole = Object.fromEntries(profs.map((p) => [p.id, p.role]));
      const sName = Object.fromEntries(seniors.map((s) => [s.id, s.full_name]));
      const condLabel = (ids) => (ids || []).map((id) => (CONDITIONS.find((c) => c.id === id) || { label: id }).label);
      const stamp = new Date().toISOString().slice(0, 10);
      await saveTextFile(`ashiken-seniors-${stamp}.csv`, toCSV(seniors, [
        { label: "Senior ID", get: (r) => r.id }, { label: "Name", get: (r) => r.full_name }, { label: "Age", get: (r) => r.age },
        { label: "Gender", get: (r) => r.gender }, { label: "Phone", get: (r) => r.phone }, { label: "Address", get: (r) => r.address },
        { label: "Emergency contact", get: (r) => r.emergency_contact }, { label: "Level", get: (r) => r.level },
        { label: "Precautions", get: (r) => condLabel(r.condition_ids) }, { label: "Notes", get: (r) => r.notes },
        { label: "Account type", get: (r) => (pRole[r.supervisor_id] === "user" ? "General user (own record)" : "Care Coach client") },
        { label: "Care Coach", get: (r) => (pRole[r.supervisor_id] === "user" ? "—" : pName[r.supervisor_id] || "Unassigned") }, { label: "Consent", get: (r) => (r.consent_given ? "Yes" : "No") },
        { label: "Consent date", get: (r) => r.consent_at }, { label: "Archived", get: (r) => (r.archived ? "Yes" : "No") }, { label: "Added on", get: (r) => r.created_at },
      ]));
      await saveTextFile(`ashiken-sessions-${stamp}.csv`, toCSV(sessions, [
        { label: "Date", get: (r) => r.session_date }, { label: "Senior", get: (r) => sName[r.senior_id] }, { label: "Senior ID", get: (r) => r.senior_id },
        { label: "Plan day", get: (r) => r.day_index + 1 }, { label: "Completion", get: (r) => r.completion }, { label: "Pain (0-10)", get: (r) => r.pain_score },
        { label: "Notes", get: (r) => r.notes }, { label: "Recorded by", get: (r) => pName[r.recorded_by] }, { label: "Recorded at", get: (r) => r.created_at },
      ]));
      await saveTextFile(`ashiken-draft-plans-${stamp}.csv`, toCSV(plans, [
        { label: "Plan ID", get: (r) => r.id }, { label: "Senior", get: (r) => sName[r.senior_id] }, { label: "Created", get: (r) => r.created_at },
        { label: "Current", get: (r) => (r.is_current ? "Yes" : "No") }, { label: "Level", get: (r) => r.settings.level },
        { label: "Days", get: (r) => r.settings.days }, { label: "Main / day", get: (r) => r.settings.exercisesPerDay }, { label: "Warm-ups / day", get: (r) => r.settings.warmupPerDay },
        { label: "Precautions", get: (r) => condLabel(r.settings.activeConditionIds) },
      ]));
      await saveTextFile(`ashiken-saved-plans-${stamp}.csv`, toCSV(savedPlans, [
        { label: "Saved on", get: (r) => r.saved_at }, { label: "Senior", get: (r) => sName[r.senior_id] }, { label: "Senior ID", get: (r) => r.senior_id },
        { label: "Saved by", get: (r) => r.saved_by_name }, { label: "Note", get: (r) => r.note },
        { label: "Level", get: (r) => r.settings.level }, { label: "Days", get: (r) => (r.day_plans || []).length },
        { label: "Precautions", get: (r) => condLabel(r.settings.activeConditionIds) },
        { label: "Exercises", get: (r) => (r.day_plans || []).map((d, i) => `Day ${i + 1}: ` + [...(d.warmup || []), ...(d.main || []), ...(d.focus || [])].map((e) => e.name).join(", ")).join(" | ") },
        { label: "Saved plan ID", get: (r) => r.id },
      ]));
      await saveTextFile(`ashiken-accounts-${stamp}.csv`, toCSV(profs, [
        { label: "Name", get: (r) => r.full_name }, { label: "Email", get: (r) => r.email }, { label: "Phone", get: (r) => r.phone },
        { label: "Account type", get: (r) => roleLabel(r.role) }, { label: "Status", get: (r) => r.status }, { label: "Joined", get: (r) => r.created_at },
      ]));
    } catch (err) { setError(err); }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <PageTitle kicker="Progress at a glance" title="Reports" subtitle="Activity across every Care Coach and general user."
        right={<Button onClick={download} disabled={busy}>{busy ? "Preparing…" : <><Download size={15} aria-hidden="true" />Export all data (CSV)</>}</Button>} />
      <ErrorBox error={error} onClose={() => setError(null)} />
      {!overview ? <Spinner /> : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {(() => {
              // Share of active seniors who exercised at least once in the last 30 days.
              const share = totals.seniors ? totals.active30 / totals.seniors : 0;
              const st = share >= 0.75 ? "good" : share >= 0.4 ? "mid" : "low";
              return <>
                <ScoreTile value={totals.seniors} label="Active seniors & users" statusLabel="" />
                <ScoreTile value={totals.active30} label="Exercised in last 30 days" status={st} progress={share}
                  statusLabel={Math.round(share * 100) + "% of everyone"} />
                <ScoreTile value={totals.sessions30} label="Sessions in last 30 days" statusLabel="" />
              </>;
            })()}
          </div>
          <SectionCard title="By Care Coach">
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-neutral-500 border-b border-neutral-200">
                  <th className="py-2 px-1 font-medium">Care Coach</th><th className="py-2 px-1 font-medium text-right">Seniors</th>
                  <th className="py-2 px-1 font-medium text-right">Active 30d</th><th className="py-2 px-1 font-medium text-right">Sessions 30d</th>
                  <th className="py-2 px-1 font-medium text-right">All sessions</th><th className="py-2 px-1 font-medium text-right">Saved plans</th>
                  <th className="py-2 px-1 font-medium text-right">None saved</th>
                </tr></thead>
                <tbody>
                  {bySupervisor.map((r) => (
                    <tr key={r.name} className="border-b border-neutral-100">
                      <td className="py-2 px-1">{r.name}</td><td className="py-2 px-1 text-right">{r.seniors}</td>
                      <td className="py-2 px-1 text-right">{r.active30}</td><td className="py-2 px-1 text-right">{r.sessions30}</td>
                      <td className="py-2 px-1 text-right">{r.total}</td><td className="py-2 px-1 text-right">{r.saved}</td>
                      <td className={"py-2 px-1 text-right " + (r.noSaved ? "text-amber-700" : "")}>{r.noSaved}</td>
                    </tr>
                  ))}
                  {bySupervisor.length === 0 && <tr><td colSpan={7} className="py-3 text-neutral-400">No seniors yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </SectionCard>
          <p className="text-xs text-neutral-400">The export downloads five spreadsheets (seniors and general users' records, sessions, current draft plans, saved plans, accounts) that open in Excel or Google Sheets. They contain personal and health information — store them securely and don't share them outside the programme.</p>
        </>
      )}
    </div>
  );
}

/* ======================= My account ======================= */
export function AccountScreen({ me, onUpdated, onSignOut }) {
  const [f, setF] = useState({ full_name: me.full_name || "", phone: me.phone || "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [error, setError] = useState(null);
  const web = api.WEB_URL;
  return (
    <div className="space-y-4">
      <PageTitle kicker="Your details" title="My account" subtitle={me.email + " · " + roleLabel(me.role)} />
      <SectionCard title="Your details">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Full name"><input className={inputCls} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <div className="flex items-center gap-3 mt-3">
          <Button disabled={busy} onClick={async () => {
            setBusy(true); setError(null); setMsg(null);
            try { onUpdated(await api.updateMyProfile(me.id, f)); setMsg("Saved."); } catch (err) { setError(err); }
            setBusy(false);
          }}>Save</Button>
          {msg && <span className="text-sm text-brand">{msg}</span>}
        </div>
        <div className="mt-3"><ErrorBox error={error} /></div>
      </SectionCard>
      <SectionCard>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={onSignOut}>Sign out</Button>
          {web && <a className="px-4 py-2.5 rounded-xl text-sm text-neutral-600 hover:bg-neutral-100" href={web.replace(/\/$/, "") + "/privacy.html"} target="_blank" rel="noreferrer">Privacy policy</a>}
          {SUPPORT_EMAIL && <a className="px-4 py-2.5 rounded-xl text-sm text-neutral-600 hover:bg-neutral-100" href={"mailto:" + SUPPORT_EMAIL}>Contact support</a>}
        </div>
      </SectionCard>
      <SectionCard title="Delete my account" subtitle={me.role === "user" ? "Removes your login, your profile, your exercise plans and your session history permanently." : "Removes your login and profile permanently. Seniors you look after are kept by the programme and handed to another Care Coach by an admin."}>
        <DeleteAccountButton />
      </SectionCard>
    </div>
  );
}

export function DeleteAccountButton() {
  const [error, setError] = useState(null);
  return (
    <>
      <Button variant="danger" onClick={async () => {
        if (!window.confirm("Permanently delete your account? You will be signed out and cannot undo this.")) return;
        try { await api.deleteMyAccount(); } catch (err) { setError(err); }
      }}>Delete my account</Button>
      <div className="mt-2"><ErrorBox error={error} /></div>
    </>
  );
}
