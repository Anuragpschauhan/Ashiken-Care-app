import React, { useState } from "react";
import * as api from "../lib/api.js";
import { ArrowLeft } from "lucide-react";
import { BrandShapes, Button, ErrorBox, Field, inputCls, Notice } from "../components/ui.jsx";

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "";

// onHome: when given, shows an "All apps" link back to the app chooser (#apps).
function Shell({ children, onHome = null }) {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-10 safe-top overflow-hidden">
      <BrandShapes />
      {onHome && (
        <button type="button" onClick={onHome}
          className="absolute top-4 right-4 z-20 inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-white/90 ring-1 ring-black/5 shadow-sm text-sm font-medium text-brand hover:bg-brand-tint">
          <ArrowLeft size={15} aria-hidden="true" /> All apps
        </button>
      )}
      <div className="relative z-10 w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <img src="brand/ashiken-logo.png" alt="Ashiken — Blessing of Good Health" className="w-48 h-auto" />
          <div className="mt-4 font-display text-xl font-bold text-accent-deep leading-tight">Welcome to</div>
          <div className="font-display text-3xl font-bold text-brand leading-tight">Ashiken Care</div>
          <div className="text-sm text-neutral-500 mt-1">Safe exercise plans for older adults</div>
        </div>
        {children}
      </div>
    </div>
  );
}

const ACCOUNT_TYPES = {
  user: {
    title: "I'm a general user",
    blurb: "Create a free account and build your own exercise plan straight away.",
    signupTitle: "Create your account",
  },
  coach: {
    title: "I'm a Care Coach",
    blurb: "For Ashiken programme staff who look after seniors.",
    signupTitle: "Create a Care Coach account",
  },
};

export function LoginScreen({ onHome = null } = {}) {
  // mode: "choose" (two options) | "signin" | "signup" | "forgot"
  const [mode, setMode] = useState("choose");
  const [accountType, setAccountType] = useState("user");
  const [f, setF] = useState({ email: "", password: "", fullName: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = (m) => { setMode(m); setError(null); setInfo(null); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null); setInfo(null);
    try {
      if (mode === "signin") await api.signIn(f.email.trim(), f.password);
      else if (mode === "signup") {
        if (!f.fullName.trim()) throw new Error("Please enter your full name.");
        if (f.password.length < 8) throw new Error("Use a password of at least 8 characters.");
        const res = await api.signUp({ email: f.email.trim(), password: f.password, fullName: f.fullName.trim(), phone: f.phone.trim(), accountType });
        if (!res.session) setInfo("Check your email to confirm your address, then sign in." + (accountType === "coach" ? " An admin will approve your Care Coach account before you can see any seniors." : ""));
      } else {
        await api.sendPasswordReset(f.email.trim());
        setInfo("If that email has an account, a password-reset link is on its way.");
      }
    } catch (err) { setError(err); }
    setBusy(false);
  };

  if (mode === "choose") {
    return (
      <Shell onHome={onHome}>
        <div className="space-y-3">
          {Object.entries(ACCOUNT_TYPES).map(([id, t]) => (
            <button key={id} onClick={() => { setAccountType(id); go("signup"); }}
              className="w-full text-left rounded-3xl bg-panel p-4 hover:bg-brand-soft transition">
              <div className="font-semibold text-neutral-800">{t.title}</div>
              <div className="text-sm text-neutral-500 mt-0.5">{t.blurb}</div>
            </button>
          ))}
          <p className="text-xs text-neutral-500 px-1 leading-relaxed">
            General users can sign up and start right away. Care Coach accounts are for Ashiken staff and need approval from an admin before they can be used.
          </p>
          <div className="rounded-3xl bg-panel p-4 flex items-center justify-between gap-3">
            <span className="text-sm text-neutral-600">Already have an account?</span>
            <Button onClick={() => go("signin")}>Sign in</Button>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell onHome={onHome}>
      <form onSubmit={submit} className="rounded-3xl bg-panel p-5 space-y-3">
        <h1 className="font-semibold text-neutral-800 text-lg">
          {mode === "signin" ? "Sign in" : mode === "signup" ? ACCOUNT_TYPES[accountType].signupTitle : "Reset password"}
        </h1>
        {mode === "signin" && <p className="text-xs text-neutral-500 -mt-1">One sign-in for everyone — the app opens the right view for your account.</p>}
        {mode === "signup" && (
          <>
            <Field label="Full name"><input className={inputCls} value={f.fullName} onChange={set("fullName")} autoComplete="name" /></Field>
            <Field label="Phone (optional)"><input className={inputCls} value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" /></Field>
          </>
        )}
        <Field label="Email"><input className={inputCls} type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></Field>
        {mode !== "forgot" && (
          <Field label="Password"><input className={inputCls} type="password" value={f.password} onChange={set("password")} autoComplete={mode === "signup" ? "new-password" : "current-password"} required /></Field>
        )}
        {mode === "signup" && (
          <p className="text-xs text-neutral-500">
            {accountType === "coach"
              ? "Your account can't see anything until an admin approves it and assigns seniors to you."
              : "You can start straight away. Your details and plans are private to you and the Ashiken programme admins."}
          </p>
        )}
        <ErrorBox error={error} />
        {info && <Notice tone="green">{info}</Notice>}
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
        </Button>
        <div className="flex justify-between text-sm pt-1 gap-2 flex-wrap">
          <button type="button" className="inline-flex items-center gap-1 text-brand" onClick={() => go("choose")}><ArrowLeft size={15} aria-hidden="true" />Back</button>
          {mode === "signin" && <button type="button" className="text-neutral-500" onClick={() => go("forgot")}>Forgot password?</button>}
          {mode === "signup" && <button type="button" className="text-neutral-500" onClick={() => setAccountType(accountType === "user" ? "coach" : "user")}>
            {accountType === "user" ? "I'm a Care Coach instead" : "I'm a general user instead"}</button>}
        </div>
      </form>
    </Shell>
  );
}

export function SetNewPasswordScreen({ onDone }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  return (
    <Shell>
      <form className="rounded-3xl bg-panel p-5 space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError(null);
        try { if (pw.length < 8) throw new Error("Use at least 8 characters."); await api.updatePassword(pw); onDone(); } catch (err) { setError(err); }
        setBusy(false);
      }}>
        <h1 className="font-semibold text-neutral-800 text-lg">Choose a new password</h1>
        <Field label="New password"><input className={inputCls} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
        <ErrorBox error={error} />
        <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Save password"}</Button>
      </form>
    </Shell>
  );
}

export function PendingScreen({ profile, onRefresh, onSignOut, onDelete }) {
  const disabled = profile && profile.status === "disabled";
  return (
    <Shell>
      <div className="rounded-3xl bg-panel p-5 space-y-3">
        <h1 className="font-semibold text-neutral-800 text-lg">{disabled ? "Account disabled" : "Waiting for approval"}</h1>
        <p className="text-sm text-neutral-600">
          {disabled
            ? "An admin has turned off access for this account. Contact your programme admin if this is a mistake."
            : <>Hi {profile && profile.full_name ? profile.full_name.split(" ")[0] : "there"} — your account ({profile && profile.email}) has been created. An admin needs to approve your Care Coach account before you can add seniors or build plans.</>}
        </p>
        {SUPPORT_EMAIL && <p className="text-xs text-neutral-500">Questions: <a className="text-brand underline" href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a></p>}
        <div className="flex gap-2 flex-wrap pt-1">
          {!disabled && <Button onClick={onRefresh}>Check again</Button>}
          <Button variant="ghost" onClick={onSignOut}>Sign out</Button>
        </div>
        <button onClick={onDelete} className="text-xs text-red-600 underline pt-2">Delete my account</button>
      </div>
    </Shell>
  );
}

export function NotConfiguredScreen() {
  return (
    <Shell>
      <Notice>
        <div className="font-medium mb-1">Backend not connected yet</div>
        Copy <code>.env.example</code> to <code>.env</code>, paste in your Supabase project URL and anon key, then rebuild. See SETUP.md, step 2.
      </Notice>
    </Shell>
  );
}
