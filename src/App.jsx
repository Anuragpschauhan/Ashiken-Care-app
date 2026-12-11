import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, BookOpen, Dumbbell, Settings, SlidersHorizontal, UserCog, Users } from "lucide-react";
import * as api from "./lib/api.js";
import { isNative, handleBackOverride } from "./lib/platform.js";
import { Spinner, ErrorBox, PageTitle, Notice, roleLabel, BrandShapes } from "./components/ui.jsx";
import { LoginScreen, PendingScreen, SetNewPasswordScreen, NotConfiguredScreen } from "./screens/Auth.jsx";
import { LandingScreen } from "./screens/Landing.jsx";
import { AppHubScreen, ComingSoonScreen, APPS } from "./screens/AppHub.jsx";
import { SeniorsList, SeniorForm, SeniorDetail } from "./screens/Seniors.jsx";
import { LibraryScreen, LevelsScreen } from "./screens/Library.jsx";
import { TeamScreen, ReportsScreen, AccountScreen } from "./screens/Admin.jsx";

// Bottom/top navigation for each kind of account. ("supervisor" is the
// database name for a Care Coach.)
const NAV = {
  user: [
    { id: "home", label: "My plan", icon: Dumbbell },
    { id: "library", label: "Library", icon: BookOpen },
    { id: "account", label: "Account", icon: Settings },
  ],
  supervisor: [
    { id: "seniors", label: "My seniors", icon: Users },
    { id: "library", label: "Library", icon: BookOpen },
    { id: "account", label: "Account", icon: Settings },
  ],
  admin: [
    { id: "seniors", label: "Seniors", icon: Users },
    { id: "team", label: "Accounts", icon: UserCog },
    { id: "reports", label: "Reports", icon: BarChart3 },
    { id: "library", label: "Library", icon: BookOpen },
    { id: "levels", label: "Levels", icon: SlidersHorizontal },
    { id: "account", label: "Account", icon: Settings },
  ],
};

export default function App() {
  if (!api.isConfigured) return <NotConfiguredScreen />;
  return <AuthedApp />;
}

function AuthedApp() {
  const [session, setSession] = useState(undefined);
  const [recovering, setRecovering] = useState(false);
  const [me, setMe] = useState(null);
  const [error, setError] = useState(null);
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    api.getSession().then(setSession);
    return api.onAuthChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setSession(s);
    });
  }, []);

  const loadMe = useCallback(async () => {
    if (!session) { setMe(null); return; }
    try { setMe(await api.getMyProfile(session.user.id)); } catch (err) { setError(err); }
  }, [session && session.user.id]);
  useEffect(() => { loadMe(); }, [loadMe]);

  if (session === undefined) return <Spinner />;
  if (recovering && session) return <SetNewPasswordScreen onDone={() => setRecovering(false)} />;
  if (!session) {
    // The marketing page is the front door on the web; its "Log in" buttons open the
    // app chooser at #apps, where Ashiken Care opens the sign-in screen at #login.
    // The Android app goes straight to sign-in.
    const goto = (h) => { window.location.hash = h; window.scrollTo(0, 0); };
    if (isNative() || hash === "#login") {
      return <LoginScreen onHome={isNative() ? null : () => goto("apps")} />;
    }
    if (hash === "#apps") {
      return <AppHubScreen onHome={() => goto("")} onOpenCare={() => goto("login")} onOpenApp={(id) => goto("apps/" + id)} />;
    }
    const placeholder = APPS.find((a) => !a.live && hash === "#apps/" + a.id);
    if (placeholder) {
      return <ComingSoonScreen appId={placeholder.id} onBack={() => goto("apps")} onOpenCare={() => goto("login")} />;
    }
    return <LandingScreen onLogin={() => goto("apps")} />;
  }
  if (error) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!me) return <Spinner label="Loading your account…" />;
  if (me.status !== "active") {
    return <PendingScreen profile={me} onRefresh={loadMe} onSignOut={api.signOut}
      onDelete={async () => { if (window.confirm("Permanently delete your account?")) await api.deleteMyAccount(); }} />;
  }
  return <Main me={me} setMe={setMe} />;
}

function Main({ me, setMe }) {
  const isAdmin = me.role === "admin";
  const isUser = me.role === "user"; // general user
  const homeTab = isUser ? "home" : "seniors";
  const [stack, setStack] = useState([{ name: homeTab }]);
  const route = stack[stack.length - 1];
  const go = (r) => setStack((s) => [...s, r]);
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const tab = (id) => setStack([{ name: id }]);

  const [lib, setLib] = useState(null);
  const [libError, setLibError] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [filterSupervisor, setFilterSupervisor] = useState(null);
  const [listKey, setListKey] = useState(0);

  const loadLib = useCallback(() => api.listExercises().then(setLib).catch(setLibError), []);
  const loadProfiles = useCallback(async () => { if (isAdmin) setProfiles(await api.listProfiles()); }, [isAdmin]);
  useEffect(() => { loadLib(); loadProfiles(); }, [loadLib, loadProfiles]);

  // Android hardware back button walks back through screens.
  useEffect(() => {
    if (!isNative()) return;
    let remove = () => {};
    import("@capacitor/app").then(({ App: CapApp }) => {
      const h = CapApp.addListener("backButton", () => {
        if (handleBackOverride()) return; // e.g. close an open saved plan first
        setStack((s) => { if (s.length > 1) return s.slice(0, -1); CapApp.minimizeApp(); return s; });
      });
      remove = () => h.then((x) => x.remove());
    });
    return () => remove();
  }, []);

  // Care Coaches (and admins) who can be given seniors — never general users.
  const supervisors = profiles.filter((p) => p.status === "active" && p.role !== "user");

  const saveExercises = async (changed) => {
    const ids = lib.exercises.map((e) => e.id);
    changed.forEach((c) => { if (!ids.includes(c.id)) ids.push(c.id); });
    await api.upsertExercises(changed, ids);
    setLib((prev) => {
      const map = new Map(changed.map((c) => [c.id, c]));
      const updated = prev.exercises.map((e) => map.get(e.id) || e);
      changed.forEach((c) => { if (!prev.exercises.some((e) => e.id === c.id)) updated.push(c); });
      return { ...prev, exercises: updated };
    });
  };

  const nav = NAV[isAdmin ? "admin" : isUser ? "user" : "supervisor"];
  const rootTab = stack[0].name;

  let screen;
  if (!lib) screen = libError ? <ErrorBox error={libError} /> : <Spinner label="Loading exercise library…" />;
  else if (route.name === "home" && isUser) screen = <MyHome me={me} exercises={lib.exercises} />;
  else if (route.name === "seniors" && !isUser) screen = (
    <SeniorsList key={listKey} me={me} isAdmin={isAdmin} supervisors={supervisors} filterSupervisor={filterSupervisor} setFilterSupervisor={setFilterSupervisor}
      onOpen={(id) => go({ name: "senior", id })} onAdd={() => go({ name: "newSenior" })} />
  );
  else if (route.name === "newSenior") screen = (
    <div className="space-y-4">
      <PageTitle kicker="New profile" title="Add a senior" onBack={back} />
      <SeniorForm isAdmin={isAdmin} supervisors={supervisors} me={me}
        onSaved={(s) => { setListKey((k) => k + 1); setStack([{ name: "seniors" }, { name: "senior", id: s.id }]); }} onCancel={back} />
    </div>
  );
  else if (route.name === "senior") screen = (
    <SeniorDetail key={route.id} seniorId={route.id} me={me} isAdmin={isAdmin} supervisors={supervisors} people={profiles} exercises={lib.exercises}
      onBack={() => { setListKey((k) => k + 1); back(); }} onDeleted={() => { setListKey((k) => k + 1); setStack([{ name: "seniors" }]); }} />
  );
  else if (route.name === "library") screen = (
    <LibraryScreen exercises={lib.exercises} fromDb={lib.fromDb} isAdmin={isAdmin} onSave={saveExercises}
      onPublish={async () => { await api.publishStarterLibrary(); await loadLib(); }} />
  );
  else if (route.name === "levels" && isAdmin) screen = <LevelsScreen exercises={lib.exercises} fromDb={lib.fromDb} onSave={saveExercises} />;
  else if (route.name === "team" && isAdmin) screen = (
    <TeamScreen me={me} profiles={profiles} reloadProfiles={loadProfiles}
      onOpenSupervisor={(id) => { setFilterSupervisor(id); setStack([{ name: "seniors" }]); }}
      onOpenSenior={(id) => go({ name: "senior", id })} />
  );
  else if (route.name === "reports" && isAdmin) screen = <ReportsScreen profiles={profiles} />;
  else if (route.name === "account") screen = <AccountScreen me={me} onUpdated={setMe} onSignOut={api.signOut} />;
  else screen = <Notice tone="stone">Not available.</Notice>;

  const pendingCount = profiles.filter((p) => p.status === "pending").length;

  return (
    <div className="relative min-h-screen pb-24 md:pb-0">
      {/* Brand corner shapes, only on wide screens where there's empty margin beside the content. */}
      <BrandShapes small className="hidden xl:block fixed top-[70px]" />
      <header className="no-print bg-white sticky top-0 z-20 safe-top">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="brand/ashiken-mark.png" alt="" className="w-9 h-auto flex-shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold leading-tight"><span className="text-brand-logo">Ashi</span><span className="text-accent">ken</span> <span className="text-neutral-700">Care</span></div>
              <div className="text-[11px] text-neutral-500 truncate">{me.full_name || me.email} · {roleLabel(me.role)}</div>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-1">
            {nav.map((n) => (
              <button key={n.id} onClick={() => tab(n.id)}
                className={"inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium relative " + (rootTab === n.id ? "bg-brand text-white" : "text-neutral-600 hover:bg-neutral-100")}>
                <n.icon size={16} aria-hidden="true" />{n.label}
                {n.id === "team" && pendingCount > 0 && <span className="absolute -top-1 -right-1 bg-accent text-neutral-900 text-[10px] rounded-full w-4 h-4 flex items-center justify-center">{pendingCount}</span>}
              </button>
            ))}
          </nav>
        </div>
        {/* Teal-to-orange line, the two logo colours. */}
        <div className="h-[3px] bg-gradient-to-r from-brand-logo via-brand-logo to-accent" />
      </header>

      <main className="relative z-10 max-w-5xl mx-auto px-4 py-5">{screen}</main>

      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-neutral-200 flex" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {nav.map((n) => (
          <button key={n.id} onClick={() => tab(n.id)}
            className={"flex-1 pt-2 pb-1.5 flex flex-col items-center gap-1 text-[11px] font-medium relative " + (rootTab === n.id ? "text-brand font-bold" : "text-neutral-500")}>
            <span className={"relative px-4 py-1 rounded-full transition " + (rootTab === n.id ? "bg-brand-soft" : "")}>
              <n.icon size={22} strokeWidth={rootTab === n.id ? 2.25 : 1.75} aria-hidden="true" />
              {n.id === "team" && pendingCount > 0 && <span className="absolute top-0 right-2 w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-white" aria-label={pendingCount + " waiting for approval"} />}
            </span>
            {n.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

/* A general user's home: their own profile and plan. First time in, they fill
   in their profile; after that this shows their plan directly. */
function MyHome({ me, exercises }) {
  const [recordId, setRecordId] = useState(undefined); // undefined = loading, null = none yet
  const [error, setError] = useState(null);
  useEffect(() => {
    api.listSeniors().then((rows) => setRecordId(rows.length ? rows[0].id : null)).catch(setError);
  }, []);
  if (error) return <ErrorBox error={error} />;
  if (recordId === undefined) return <Spinner />;
  if (recordId === null) {
    return (
      <div className="space-y-4">
        <PageTitle kicker="Welcome!" title="Let's set up your profile" subtitle="This helps the app pick exercises that are safe for you." />
        <SeniorForm selfMode me={me} supervisors={[]} initial={null}
          onSaved={(s) => setRecordId(s.id)} onCancel={() => {}} />
      </div>
    );
  }
  return <SeniorDetail key={recordId} seniorId={recordId} me={me} isAdmin={false} supervisors={[]} exercises={exercises} selfMode onBack={null} onDeleted={() => setRecordId(null)} />;
}
