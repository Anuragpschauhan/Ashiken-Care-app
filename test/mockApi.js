/* In-memory stand-in for src/lib/api.js, used ONLY for local UI testing
   (npm run build with MOCK=1). Mimics the database access rules. */
import SEED_EXERCISES from "../src/data/seedExercises.json";
export const isConfigured = true;
export const WEB_URL = "https://ashiken-care.example";
const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

const db = {
  profiles: [
    { id: "a", email: "admin@ashiken.org", full_name: "Anurag (Admin)", role: "admin", status: "active", created_at: now() },
    { id: "s1", email: "sunita@ashiken.org", full_name: "Sunita Patil", phone: "98200 11111", role: "supervisor", status: "active", created_at: now() },
    { id: "s2", email: "ravi@ashiken.org", full_name: "Ravi Kumar", role: "supervisor", status: "active", created_at: now() },
    { id: "p", email: "new@ashiken.org", full_name: "Meena Joshi", role: "supervisor", status: "pending", created_at: now() },
    { id: "u1", email: "priya@gmail.com", full_name: "Priya Sharma", role: "user", status: "active", created_at: now() },
    { id: "u2", email: "arjun@gmail.com", full_name: "Arjun Rao", role: "user", status: "active", created_at: now() },
  ],
  seniors: [], plans: [], sessions: [], exercises: [],
};
function addSenior(full_name, age, gender, sup, level, conds) {
  const s = { id: uid(), full_name, age, gender, level, condition_ids: conds, supervisor_id: sup, consent_given: true, consent_at: now(), created_at: now(), updated_at: now(), archived: false, notes: null };
  db.seniors.push(s); return s;
}
const k = addSenior("Kamla Devi", 72, "Female", "s1", "Beginner", ["knee"]);
addSenior("Mohan Lal", 78, "Male", "s1", "Intermediate", []);
addSenior("Shanti Bai", 81, "Female", "s2", "Beginner", ["osteoporosis", "spine"]);
addSenior("Gopal Rao", 69, "Male", null, "Advanced", []);
const priya = addSenior("Priya Sharma", 58, "Female", "u1", "Beginner", ["shoulder"]);
db.sessions.push({ id: uid(), senior_id: priya.id, day_index: 0, session_date: daysAgo(2), completion: "full", pain_score: 0, notes: null, recorded_by: "u1", created_at: now() });
[[1, "full", 2], [3, "partial", 4], [6, "full", null], [10, "missed", null]].forEach(([d, c, p], i) =>
  db.sessions.push({ id: uid(), senior_id: k.id, day_index: i % 3, session_date: daysAgo(d), completion: c, pain_score: p, notes: i === 1 ? "Stopped early — tired" : null, recorded_by: "s1", created_at: now() }));

const asUser = new URLSearchParams(location.search).get("as");
let session = asUser ? { user: { id: asUser } } : null;
let listeners = [];
const me = () => db.profiles.find((p) => p.id === (session && session.user.id));
const isAdmin = () => me() && me().role === "admin" && me().status === "active";
const active = () => me() && me().status === "active";
const canSenior = (sid) => isAdmin() || (active() && db.seniors.some((s) => s.id === sid && s.supervisor_id === me().id));
const visibleSeniors = () => db.seniors.filter((s) => canSenior(s.id));
const delay = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 60));

export async function getSession() { return session; }
export function onAuthChange(cb) { listeners.push(cb); return () => { listeners = listeners.filter((l) => l !== cb); }; }
const emit = () => listeners.forEach((l) => l("SIGNED_IN", session));
export async function signIn(email) {
  const p = db.profiles.find((x) => x.email === email); if (!p) throw new Error("Invalid login credentials");
  session = { user: { id: p.id } }; emit();
}
export async function signUp({ email, fullName, accountType }) {
  const general = accountType === "user";
  const p = { id: uid(), email, full_name: fullName, role: general ? "user" : "supervisor", status: general ? "active" : "pending", created_at: now() };
  db.profiles.push(p); session = { user: { id: p.id } }; emit(); return { session };
}
export async function signOut() { session = null; listeners.forEach((l) => l("SIGNED_OUT", null)); }
export async function sendPasswordReset() {}
export async function updatePassword() {}
export async function getMyProfile(id) { return delay(db.profiles.find((p) => p.id === id)); }
export async function updateMyProfile(id, patch) { Object.assign(db.profiles.find((p) => p.id === id), patch); return delay(me()); }
export async function deleteMyAccount() {
  if (me().role === "user") db.seniors = db.seniors.filter((s) => s.supervisor_id !== me().id);
  else db.seniors.forEach((s) => { if (s.supervisor_id === me().id) s.supervisor_id = null; }); db.profiles = db.profiles.filter((p) => p !== me()); await signOut(); }
export async function listProfiles() { return delay(isAdmin() ? db.profiles : [me()]); }
export async function updateProfile(id, patch) { if (!isAdmin()) throw new Error("Only an admin can change role"); Object.assign(db.profiles.find((p) => p.id === id), patch); return delay({}); }

function overview(s) {
  const ss = db.sessions.filter((x) => x.senior_id === s.id);
  const done = ss.filter((x) => x.completion !== "missed");
  const owner = db.profiles.find((p) => p.id === s.supervisor_id) || {};
  return { ...s, supervisor_name: owner.full_name || null, owner_role: owner.role || null,
    sessions_done: done.length, sessions_30d: done.filter((x) => x.session_date >= daysAgo(30)).length,
    last_session: ss.map((x) => x.session_date).sort().pop() || null, plans_count: db.plans.filter((p) => p.senior_id === s.id).length };
}
export async function listSeniors() { return delay(visibleSeniors().map(overview).sort((a, b) => a.full_name.localeCompare(b.full_name))); }
export async function getSenior(id) { if (!canSenior(id)) throw new Error("Not found"); return delay(db.seniors.find((s) => s.id === id)); }
export async function createSenior(s) {
  if (!active()) throw new Error("new row violates row-level security policy");
  const row = { id: uid(), condition_ids: [], archived: false, created_at: now(), updated_at: now(), ...s, consent_at: s.consent_given ? now() : null };
  if (!isAdmin()) row.supervisor_id = me().id;
  db.seniors.push(row); return delay(row);
}
export async function updateSenior(id, patch) {
  if (!canSenior(id)) throw new Error("not allowed");
  const s = db.seniors.find((x) => x.id === id);
  if (!isAdmin() && "supervisor_id" in patch && patch.supervisor_id !== s.supervisor_id) throw new Error("Only an admin can reassign a senior");
  Object.assign(s, patch, { updated_at: now() }); return delay(s);
}
export async function deleteSenior(id) { if (!isAdmin()) throw new Error("not allowed"); db.seniors = db.seniors.filter((s) => s.id !== id); }
const toPlan = (r) => r && ({ id: r.id, seniorId: r.senior_id, settings: r.settings, dayPlans: r.day_plans, ...r.meta, isCurrent: r.is_current, createdAt: r.created_at });
const plansFor = (sid) => db.plans.filter((p) => p.senior_id === sid && canSenior(sid)).sort((a, b) => b.created_at.localeCompare(a.created_at));
export async function getCurrentPlan(sid) { return delay(toPlan(plansFor(sid)[0]) || null); }
export async function listPlans(sid) { return delay(plansFor(sid).map((r) => ({ id: r.id, createdAt: r.created_at, settings: r.settings, isCurrent: r.is_current }))); }
export async function getPlan(id) { return delay(toPlan(db.plans.find((p) => p.id === id))); }
export async function createPlan(sid, plan, settings) {
  if (!canSenior(sid)) throw new Error("not allowed");
  db.plans.forEach((p) => { if (p.senior_id === sid) p.is_current = false; });
  const { dayPlans, ...meta } = plan;
  const r = { id: uid(), senior_id: sid, settings, day_plans: dayPlans, meta, is_current: true, created_at: now() };
  db.plans.push(r); return delay(toPlan(r));
}
export async function updatePlan(plan) {
  const r = db.plans.find((p) => p.id === plan.id); if (!canSenior(r.senior_id)) throw new Error("not allowed");
  r.day_plans = plan.dayPlans; r.settings = plan.settings; window.__planSaves = (window.__planSaves || 0) + 1; return delay(toPlan(r));
}
// Saved plans: frozen, date-stamped copies (mirrors src/lib/api.js).
db.saved_plans = [];
export async function listSavedPlans(sid) {
  if (!canSenior(sid)) throw new Error("not allowed");
  return delay(db.saved_plans.filter((r) => r.seniorId === sid).sort((a, b) => b.savedAt.localeCompare(a.savedAt))
    .map(({ id, savedAt, savedByName, note, settings }) => ({ id, savedAt, savedByName, note, settings })));
}
export async function getSavedPlan(id) { return delay(structuredClone(db.saved_plans.find((r) => r.id === id) || null)); }
export async function savePlan(sid, plan, note) {
  if (!canSenior(sid)) throw new Error("not allowed");
  const { savedAsId, savedAt, edited, id: _id, ...rest } = structuredClone(plan);
  const r = { ...rest, id: uid(), seniorId: sid, sourcePlanId: plan.id || null, note: note || null,
              savedAt: now(), savedByName: me().full_name, isSavedCopy: true };
  db.saved_plans.push(r); return delay(structuredClone(r));
}
export async function deleteSavedPlan(id) { db.saved_plans = db.saved_plans.filter((r) => r.id !== id); }
export async function listSessions(sid) { return delay(db.sessions.filter((s) => s.senior_id === sid && canSenior(sid)).sort((a, b) => b.session_date.localeCompare(a.session_date))); }
export async function createSession(s) { if (!canSenior(s.senior_id)) throw new Error("not allowed"); const r = { id: uid(), created_at: now(), recorded_by: me().id, ...s }; db.sessions.push(r); return delay(r); }
export async function deleteSession(id) { db.sessions = db.sessions.filter((s) => s.id !== id); }
export async function exportAll() { return delay({ seniors: visibleSeniors(), sessions: db.sessions.filter((s) => canSenior(s.senior_id)), profiles: db.profiles, plans: db.plans.filter((p) => canSenior(p.senior_id)) }); }
export async function listExercises() { return db.exercises.length ? { exercises: structuredClone(db.exercises), fromDb: true } : { exercises: SEED_EXERCISES, fromDb: false }; }
export async function upsertExercises(list) { if (!isAdmin()) throw new Error("not allowed"); list.forEach((e) => { const i = db.exercises.findIndex((x) => x.id === e.id); if (i >= 0) db.exercises[i] = e; else db.exercises.push(e); }); }
export async function publishStarterLibrary() { await upsertExercises(structuredClone(SEED_EXERCISES)); }
export async function uploadExerciseImage() { return "exercise-images/standing-squat.jpg"; }
window.__db = db;
