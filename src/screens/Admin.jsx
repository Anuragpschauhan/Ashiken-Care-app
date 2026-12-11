import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api.js";
import { CONDITIONS } from "../lib/engine.js";
import { saveTextFile, toCSV } from "../lib/platform.js";
import { Activity, ArrowRight, Ban, Check, LayoutGrid, List, MoreHorizontal, Search, X, CalendarDays, CheckCircle2, Clock, Download, HeartHandshake, Hourglass, Mail, RotateCcw, ShieldCheck, ShieldMinus, ShieldPlus, UserCheck, UserRound, Users, UserX } from "lucide-react";
import { Avatar, Button, ErrorBox, Field, inputCls, Notice, PageTitle, ScoreTile, SectionCard, Spinner, Tabs, formatDate, roleLabel } from "../components/ui.jsx";

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "";

// Icon shown with each kind of account.
const ROLE_ICON = { admin: ShieldCheck, supervisor: HeartHandshake, user: UserRound };

/* ======================= Accounts (admin) =======================
   Two lists: Care Coaches (+ admins), who need approval, and general users,
   who sign up and start straight away. */
export function TeamScreen({ me, profiles, reloadProfiles, onOpenSupervisor, onOpenSenior }) {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [view, setView] = useState("coaches");
  // "list" (default) or "cards". The cards layout is kept so the two can be compared.
  const [layout, setLayout] = useState("list");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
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

  const STATUS_CHIP = {
    active: { cls: "bg-[#E8F5E3] text-[#178A00]", icon: CheckCircle2, label: "Active" },
    pending: { cls: "bg-accent-soft text-accent-ink", icon: Clock, label: "Pending" },
    disabled: { cls: "bg-red-50 text-red-700", icon: Ban, label: "Disabled" },
  };
  const StatusChip = ({ p }) => {
    const c = STATUS_CHIP[p.status] || STATUS_CHIP.disabled;
    return (
      <span className={"inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide " + c.cls}>
        <c.icon size={12} strokeWidth={2.5} aria-hidden="true" />{c.label}
      </span>
    );
  };
  const RoleChip = ({ role }) => (
    <span className={"inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide " +
      (role === "admin" ? "bg-brand text-white" : role === "user" ? "bg-accent-soft text-accent-ink" : "bg-brand-soft text-brand")}>
      {React.createElement(ROLE_ICON[role] || HeartHandshake, { size: 12, strokeWidth: 2.5, "aria-hidden": true })}{roleLabel(role)}
    </span>
  );
  // Small icon + number + label, used for the per-person figures.
  const MiniStat = ({ icon: Icon, value, label, onClick }) => {
    const Tag = onClick ? "button" : "div";
    return (
      <Tag onClick={onClick} className={"flex-1 min-w-0 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-left " + (onClick ? "hover:ring-2 hover:ring-brand/30 transition" : "")}>
        <span className="w-8 h-8 rounded-full bg-brand-soft text-brand flex items-center justify-center flex-shrink-0"><Icon size={16} aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block text-lg font-bold text-neutral-900 leading-none">{value}</span>
          <span className="block text-[10px] font-bold uppercase tracking-wide text-neutral-500 mt-0.5 truncate">{label}</span>
        </span>
      </Tag>
    );
  };
  // Card with a soft brand-coloured band across the top and the avatar overlapping it.
  const PersonCard = ({ p, highlight, children }) => (
    <div className={"rounded-3xl bg-panel overflow-hidden " + (highlight ? "ring-2 ring-accent" : "")}>
      <div className={"h-12 " + (p.status === "disabled" ? "bg-neutral-200" : p.role === "user" ? "bg-gradient-to-r from-accent-soft to-[#FFE2B8]"
        : highlight ? "bg-gradient-to-r from-accent-soft via-brand-soft to-brand-soft" : "bg-gradient-to-r from-brand-soft to-[#CDEAEE]")} />
      <div className="px-4 pb-4 -mt-7">{children}</div>
    </div>
  );

  const StaffCard = ({ p }) => {
    const st = stats[p.id] || { seniors: 0, sessions30: 0 };
    return (
      <PersonCard p={p} highlight={p.status === "pending"}>
        <div className="flex items-end justify-between gap-3">
          <Avatar name={p.full_name} email={p.email} role={p.role} size={56} badge={ROLE_ICON[p.role]} muted={p.status === "disabled"} />
          <div className="flex gap-1.5 flex-wrap justify-end pb-1"><RoleChip role={p.role} /><StatusChip p={p} /></div>
        </div>
        <div className="mt-2 min-w-0">
          <div className="font-bold text-neutral-900 text-base">{p.full_name || "(no name)"} {p.id === me.id && <span className="text-xs font-medium text-neutral-400">· you</span>}</div>
          <div className="text-xs text-neutral-500 truncate flex items-center gap-1"><Mail size={12} aria-hidden="true" />{p.email}{p.phone ? " · " + p.phone : ""}</div>
        </div>
        {p.status === "active" && (
          <div className="flex gap-2 mt-3">
            <MiniStat icon={Users} value={overview ? st.seniors : "…"} label={st.seniors === 1 ? "senior" : "seniors"} onClick={() => onOpenSupervisor(p.id)} />
            <MiniStat icon={Activity} value={overview ? st.sessions30 : "…"} label="sessions / 30d" />
          </div>
        )}
        {p.status === "pending" && (
          <p className="mt-3 text-xs text-neutral-600 flex items-start gap-1.5"><Hourglass size={14} className="text-accent-ink flex-shrink-0 mt-px" aria-hidden="true" />
            Signed up {formatDate(p.created_at)} and is waiting for you to approve their Care Coach account.</p>
        )}
        {p.id !== me.id && (
          <div className="flex gap-2 mt-3 flex-wrap">
            {p.status === "pending" && <Button disabled={busyId === p.id} onClick={() => update(p, { status: "active", approved_at: new Date().toISOString(), approved_by: me.id })}><UserCheck size={15} aria-hidden="true" />Approve</Button>}
            {p.status === "active" && <Button variant="danger" disabled={busyId === p.id} onClick={() => window.confirm(`Turn off access for ${p.full_name || p.email}? Their seniors stay assigned to them until you reassign them.`) && update(p, { status: "disabled" })}><UserX size={15} aria-hidden="true" />Disable</Button>}
            {p.status === "disabled" && <Button variant="outline" disabled={busyId === p.id} onClick={() => update(p, { status: "active" })}><RotateCcw size={15} aria-hidden="true" />Re-enable</Button>}
            {p.status !== "pending" && (
              <Button variant="ghost" disabled={busyId === p.id} onClick={() => window.confirm(p.role === "admin" ? "Make this person a Care Coach (they will lose access to everyone else's seniors)?" : "Make this person an admin? Admins can see and change ALL data.") && update(p, { role: p.role === "admin" ? "supervisor" : "admin" })}>
                {p.role === "admin" ? <><ShieldMinus size={15} aria-hidden="true" />Make Care Coach</> : <><ShieldPlus size={15} aria-hidden="true" />Make admin</>}
              </Button>
            )}
          </div>
        )}
      </PersonCard>
    );
  };

  const UserCard = ({ p }) => {
    const st = stats[p.id] || { seniors: 0, sessions30: 0, lastSession: null, recordIds: [] };
    return (
      <PersonCard p={p}>
        <div className="flex items-end justify-between gap-3">
          <Avatar name={p.full_name} email={p.email} role="user" size={56} badge={UserRound} muted={p.status === "disabled"} />
          <div className="flex gap-1.5 flex-wrap justify-end pb-1"><RoleChip role="user" /><StatusChip p={p} /></div>
        </div>
        <div className="mt-2 min-w-0">
          <div className="font-bold text-neutral-900 text-base">{p.full_name || "(no name)"}</div>
          <div className="text-xs text-neutral-500 truncate flex items-center gap-1"><Mail size={12} aria-hidden="true" />{p.email}{p.phone ? " · " + p.phone : ""}</div>
        </div>
        <div className="flex gap-2 mt-3">
          <MiniStat icon={Activity} value={overview ? st.sessions30 : "…"} label="sessions / 30d" />
          <MiniStat icon={CalendarDays} value={formatDate(p.created_at)} label="joined" />
        </div>
        <div className="text-xs text-neutral-500 mt-2">
          {!overview ? "…" : st.recordIds.length === 0 ? "Hasn't set up their profile yet." : "Last session: " + (st.lastSession ? formatDate(st.lastSession) : "none yet")}
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          {st.recordIds[0] && <Button variant="outline" onClick={() => onOpenSenior(st.recordIds[0])}>Open profile & plan<ArrowRight size={15} aria-hidden="true" /></Button>}
          {p.status === "active" && <Button variant="danger" disabled={busyId === p.id} onClick={() => window.confirm(`Turn off access for ${p.full_name || p.email}?`) && update(p, { status: "disabled" })}><UserX size={15} aria-hidden="true" />Disable</Button>}
          {p.status === "disabled" && <Button variant="outline" disabled={busyId === p.id} onClick={() => update(p, { status: "active" })}><RotateCcw size={15} aria-hidden="true" />Re-enable</Button>}
        </div>
      </PersonCard>
    );
  };


  /* ---------- list layout ---------- */

  // "⋯" menu holding the less common actions, so each row stays tidy.
  const RowMenu = ({ items }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
      if (!open) return;
      const close = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !ref.current?.contains(e.target)) setOpen(false); };
      document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
      return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
    }, [open]);
    const shown = items.filter(Boolean);
    if (!shown.length) return <span className="w-10 flex-shrink-0" />;
    return (
      <div ref={ref} className="relative flex-shrink-0">
        <button onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="More actions"
          className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-500 hover:bg-white hover:text-brand transition">
          <MoreHorizontal size={20} aria-hidden="true" />
        </button>
        {open && (
          <div role="menu" className="absolute right-0 top-11 z-30 w-52 rounded-2xl bg-white shadow-lg ring-1 ring-black/5 py-1.5">
            {shown.map((it) => (
              <button key={it.label} role="menuitem" disabled={it.disabled} onClick={() => { setOpen(false); it.onClick(); }}
                className={"w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm text-left hover:bg-neutral-50 disabled:opacity-50 " + (it.danger ? "text-red-700" : "text-neutral-700")}>
                <it.icon size={16} aria-hidden="true" />{it.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const disableItem = (p, msg) => p.status === "active" && { label: "Disable access", icon: UserX, danger: true, disabled: busyId === p.id,
    onClick: () => window.confirm(msg || `Turn off access for ${p.full_name || p.email}?`) && update(p, { status: "disabled" }) };
  const enableItem = (p) => p.status === "disabled" && { label: "Re-enable", icon: RotateCcw, disabled: busyId === p.id, onClick: () => update(p, { status: "active" }) };

  // One row of the directory. Numbers sit in fixed-width columns on wider screens
  // so they line up and can be scanned down the list.
  const PersonRow = ({ p, role, cols, actions, sub }) => (
    <div className={"flex items-center gap-3 px-3 sm:px-4 py-3 " + (p.status === "disabled" ? "opacity-70" : "")}>
      <Avatar name={p.full_name} email={p.email} role={role} size={44} badge={ROLE_ICON[role]} muted={p.status === "disabled"} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-neutral-900 truncate">{p.full_name || "(no name)"}</span>
          {p.id === me.id && <span className="text-xs text-neutral-400">you</span>}
          <span className="hidden sm:inline-flex gap-1.5"><RoleChip role={role} /><StatusChip p={p} /></span>
        </div>
        <div className="text-xs text-neutral-500 truncate">{p.email}{p.phone ? " · " + p.phone : ""}</div>
        <div className="sm:hidden mt-1 flex gap-1.5 flex-wrap"><RoleChip role={role} /><StatusChip p={p} /></div>
        {sub && <div className="text-xs text-neutral-500 mt-1">{sub}</div>}
      </div>
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {cols.map((c) => {
          const Tag = c.onClick ? "button" : "div";
          return (
            <Tag key={c.label} onClick={c.onClick} title={c.onClick ? "Open " + c.label : undefined}
              className={"w-14 sm:w-20 text-center rounded-xl py-1 " + (c.onClick ? "hover:bg-white transition" : "") + (c.hideOnPhone ? " hidden sm:block" : "")}>
              <div className={"text-lg font-bold leading-none " + (c.tone || "text-neutral-900")}>{c.value}</div>
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-neutral-500 mt-1 leading-tight">{c.label}</div>
            </Tag>
          );
        })}
        {actions}
      </div>
    </div>
  );

  // Approval inbox: pending Care Coaches as a short to-do list.
  const ApprovalInbox = () => (
    <div className="rounded-3xl bg-[#FFF8EC] ring-2 ring-accent/60 p-3 sm:p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <SectionHeading icon={Hourglass} tone="accent">Waiting for approval ({pending.length})</SectionHeading>
        <span className="text-xs text-neutral-500 hidden sm:block">New Care Coaches can't see anything until you approve them.</span>
      </div>
      <div className="space-y-2">
        {pending.map((p) => (
          <div key={p.id} className="rounded-2xl bg-white p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <Avatar name={p.full_name} email={p.email} role="supervisor" size={44} badge={HeartHandshake} />
              <div className="min-w-0">
                <div className="text-sm text-neutral-800"><b>{p.full_name || p.email}</b> wants to join as a <b>Care Coach</b></div>
                <div className="text-xs text-neutral-500 truncate">{p.email}{p.phone ? " · " + p.phone : ""} · signed up {formatDate(p.created_at)}</div>
              </div>
            </div>
            <div className="flex gap-2 flex-shrink-0">
              <Button disabled={busyId === p.id} onClick={() => update(p, { status: "active", approved_at: new Date().toISOString(), approved_by: me.id })}><Check size={16} aria-hidden="true" />Approve</Button>
              <Button variant="ghost" disabled={busyId === p.id}
                onClick={() => window.confirm(`Decline ${p.full_name || p.email}? Their account will be turned off. You can re-enable it later from the list.`) && update(p, { status: "disabled" })}>
                <X size={16} aria-hidden="true" />Decline
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const matches = (p) => {
    const q = query.trim().toLowerCase();
    return !q || (p.full_name || "").toLowerCase().includes(q) || (p.email || "").toLowerCase().includes(q);
  };
  const ROLE_FILTERS = [["all", "All"], ["supervisor", "Care Coaches"], ["admin", "Admins"], ["disabled", "Turned off"]];
  const staffShown = others.filter(matches).filter((p) =>
    roleFilter === "all" ? true : roleFilter === "disabled" ? p.status === "disabled" : p.role === roleFilter && p.status !== "disabled");
  const usersShown = generalUsers.filter(matches);

  // Called as a function, not used as <Toolbar />, so the search box keeps focus while typing.
  const toolbar = (withRoles) => (
    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
      <label className="relative flex-1">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or email…" aria-label="Search accounts"
          className="w-full pl-9 pr-3 py-2.5 text-sm" />
      </label>
      {withRoles && (
        <div className="flex gap-1.5 overflow-x-auto">
          {ROLE_FILTERS.map(([id, label]) => (
            <button key={id} onClick={() => setRoleFilter(id)}
              className={"px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap transition " + (roleFilter === id ? "bg-brand text-white" : "bg-panel text-neutral-600 hover:bg-brand-soft")}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );

  const ListPanel = ({ children, empty }) => (
    <div className="rounded-3xl bg-panel divide-y divide-white/80 overflow-visible">
      {React.Children.count(children) ? children : <div className="p-6 text-center text-sm text-neutral-500">{empty}</div>}
    </div>
  );

  const LayoutSwitch = () => (
    <div className="inline-flex rounded-full bg-panel p-1" role="group" aria-label="Layout">
      {[["list", List, "List"], ["cards", LayoutGrid, "Cards"]].map(([id, Icon, label]) => (
        <button key={id} onClick={() => setLayout(id)} aria-pressed={layout === id}
          className={"inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition " + (layout === id ? "bg-white text-brand shadow-sm" : "text-neutral-500")}>
          <Icon size={14} aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );

  // Headline numbers across the top of the screen.
  const coachCount = staff.filter((p) => p.role === "supervisor" && p.status === "active").length;
  const SummaryTile = ({ icon: Icon, value, label, tone }) => (
    <div className={"rounded-3xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-3 " + (tone === "accent" ? "bg-accent-soft" : tone === "warm" ? "bg-[#FFF6E8]" : "bg-brand-soft")}>
      <span className={"w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 " + (tone === "accent" ? "bg-accent text-neutral-900" : tone === "warm" ? "bg-[#FFE2B8] text-accent-ink" : "bg-brand text-white")}>
        <Icon size={22} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-bold text-neutral-900 leading-none">{value}</span>
        <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-neutral-600 mt-1 leading-tight">{label}</span>
      </span>
    </div>
  );
  const SectionHeading = ({ icon: Icon, children, tone }) => (
    <h2 className={"flex items-center gap-2 text-sm font-bold uppercase tracking-wide " + (tone === "accent" ? "text-accent-ink" : "text-brand")}>
      <span className={"w-7 h-7 rounded-full flex items-center justify-center " + (tone === "accent" ? "bg-accent text-neutral-900" : "bg-brand-soft text-brand")}><Icon size={15} aria-hidden="true" /></span>
      {children}
    </h2>
  );

  return (
    <div className="space-y-4">
      <PageTitle kicker="Coaches & members" title="Accounts" subtitle="Everyone who has signed up to the app." />
      <div className="grid grid-cols-3 gap-2">
        <SummaryTile icon={HeartHandshake} value={coachCount} label="Active Care Coaches" />
        <SummaryTile icon={Hourglass} value={pending.length} label="Waiting for you" tone={pending.length ? "accent" : "warm"} />
        <SummaryTile icon={UserRound} value={generalUsers.length} label="General users" tone="warm" />
      </div>
      <div className="flex items-end gap-3">
        <div className="flex-1 min-w-0">
          <Tabs value={view} onChange={(v) => { setView(v); setQuery(""); }} tabs={[
            { id: "coaches", label: "Care Coaches & admins (" + staff.length + ")" + (pending.length ? " · " + pending.length + " waiting" : "") },
            { id: "users", label: "General users (" + generalUsers.length + ")" },
          ]} />
        </div>
        <div className="hidden sm:block pb-1.5"><LayoutSwitch /></div>
      </div>
      <div className="sm:hidden flex justify-end"><LayoutSwitch /></div>
      <ErrorBox error={error} onClose={() => setError(null)} />

      {view === "coaches" && (
        <>
          {stats.none && stats.none.seniors > 0 && (
            <Notice>{stats.none.seniors} senior(s) are unassigned — open them from <b>Seniors</b> → filter “Unassigned” → Profile to assign a Care Coach.</Notice>
          )}
          {layout === "list" ? (
            <>
              {pending.length > 0 && <ApprovalInbox />}
              <div className="space-y-3">
                <SectionHeading icon={ShieldCheck}>Care Coaches & admins ({others.length})</SectionHeading>
                {toolbar(true)}
                <ListPanel empty="No one matches.">
                  {staffShown.map((p) => {
                    const st = stats[p.id] || { seniors: 0, sessions30: 0 };
                    const active = p.status === "active";
                    return (
                      <PersonRow key={p.id} p={p} role={p.role}
                        cols={active ? [
                          { label: st.seniors === 1 ? "senior" : "seniors", value: overview ? st.seniors : "…", tone: "text-brand", onClick: () => onOpenSupervisor(p.id) },
                          { label: "sessions 30d", value: overview ? st.sessions30 : "…", hideOnPhone: true },
                        ] : []}
                        actions={<RowMenu items={p.id === me.id ? [] : [
                          p.status !== "pending" && { label: p.role === "admin" ? "Make Care Coach" : "Make admin", icon: p.role === "admin" ? ShieldMinus : ShieldPlus, disabled: busyId === p.id,
                            onClick: () => window.confirm(p.role === "admin" ? "Make this person a Care Coach (they will lose access to everyone else's seniors)?" : "Make this person an admin? Admins can see and change ALL data.") && update(p, { role: p.role === "admin" ? "supervisor" : "admin" }) },
                          disableItem(p, `Turn off access for ${p.full_name || p.email}? Their seniors stay assigned to them until you reassign them.`),
                          enableItem(p),
                        ]} />} />
                    );
                  })}
                </ListPanel>
              </div>
            </>
          ) : (
            <>
              {pending.length > 0 && (
                <div className="space-y-3 rounded-3xl bg-[#FFF8EC] p-3 sm:p-4">
                  <SectionHeading icon={Hourglass} tone="accent">Waiting for approval ({pending.length})</SectionHeading>
                  <div className="grid sm:grid-cols-2 gap-3">{pending.map((p) => <StaffCard key={p.id} p={p} />)}</div>
                </div>
              )}
              <div className="space-y-3">
                <SectionHeading icon={ShieldCheck}>Care Coaches & admins ({others.length})</SectionHeading>
                <div className="grid sm:grid-cols-2 gap-3">{others.map((p) => <StaffCard key={p.id} p={p} />)}</div>
              </div>
            </>
          )}
        </>
      )}

      {view === "users" && (
        <>
          <p className="text-sm text-neutral-500">General users signed up themselves and use the app for their own exercise plan. They don't need approval, and only they and admins can see their data.</p>
          {generalUsers.length === 0 && (
            <div className="rounded-3xl bg-panel p-8 flex flex-col items-center text-center gap-3">
              <span className="w-16 h-16 rounded-full bg-accent-soft text-accent-ink flex items-center justify-center"><UserRound size={30} aria-hidden="true" /></span>
              <div className="text-sm text-neutral-600">No general users have signed up yet.</div>
            </div>
          )}
          {generalUsers.length > 0 && (layout === "list" ? (
            <>
              {toolbar(false)}
              <ListPanel empty="No one matches.">
                {usersShown.map((p) => {
                  const st = stats[p.id] || { seniors: 0, sessions30: 0, lastSession: null, recordIds: [] };
                  return (
                    <PersonRow key={p.id} p={p} role="user"
                      sub={<>
                        {!overview ? "…" : st.recordIds.length === 0 ? "Hasn't set up their profile yet." : "Last session: " + (st.lastSession ? formatDate(st.lastSession) : "none yet")}
                        {st.recordIds[0] && <> · <button onClick={() => onOpenSenior(st.recordIds[0])} className="inline-flex items-center gap-0.5 font-bold text-brand hover:underline">Open profile & plan<ArrowRight size={13} aria-hidden="true" /></button></>}
                      </>}
                      cols={[
                        { label: "sessions 30d", value: overview ? st.sessions30 : "…", tone: "text-brand" },
                        { label: "joined", value: formatDate(p.created_at).replace(/ \d{4}$/, ""), hideOnPhone: true },
                      ]}
                      actions={<RowMenu items={[disableItem(p), enableItem(p)]} />} />
                  );
                })}
              </ListPanel>
            </>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">{generalUsers.map((p) => <UserCard key={p.id} p={p} />)}</div>
          ))}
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
