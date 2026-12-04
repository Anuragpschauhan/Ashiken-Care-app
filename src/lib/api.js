/* =========================================================================
   Data layer — every read/write to the backend goes through here, so the
   screens never talk to Supabase directly. What each user can actually
   see or change is enforced by the database (supabase/schema.sql), not by
   this file.
   ========================================================================= */
import { supabase, isConfigured } from "./supabase.js";
import SEED_EXERCISES from "../data/seedExercises.json";

export { isConfigured };
export const WEB_URL = import.meta.env.VITE_PUBLIC_WEB_URL || "";

function ok({ data, error }) {
  if (error) throw new Error(error.message || String(error));
  return data;
}

/* ---------- auth ---------- */
export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}
export function onAuthChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}
export async function signIn(email, password) {
  return ok(await supabase.auth.signInWithPassword({ email, password }));
}
// accountType: "user" (general user — active at once) or "coach" (Care Coach —
// waits for admin approval). The database decides the role from this; nobody
// can sign up as an admin.
export async function signUp({ email, password, fullName, phone, accountType }) {
  return ok(await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: fullName, phone, account_type: accountType === "user" ? "user" : "coach" }, emailRedirectTo: WEB_URL || undefined },
  }));
}
export async function signOut() { await supabase.auth.signOut(); }
export async function sendPasswordReset(email) {
  return ok(await supabase.auth.resetPasswordForEmail(email, { redirectTo: WEB_URL || undefined }));
}
export async function updatePassword(password) {
  return ok(await supabase.auth.updateUser({ password }));
}

/* ---------- profiles ---------- */
export async function getMyProfile(userId) {
  return ok(await supabase.from("profiles").select("*").eq("id", userId).maybeSingle());
}
export async function updateMyProfile(userId, patch) {
  return ok(await supabase.from("profiles").update(patch).eq("id", userId).select().single());
}
export async function deleteMyAccount() {
  ok(await supabase.rpc("delete_my_account"));
  await supabase.auth.signOut();
}
export async function listProfiles() {
  return ok(await supabase.from("profiles").select("*").order("created_at", { ascending: true }));
}
export async function updateProfile(id, patch) {
  return ok(await supabase.from("profiles").update(patch).eq("id", id).select().single());
}

/* ---------- seniors ---------- */
export async function listSeniors() {
  return ok(await supabase.from("senior_overview").select("*").order("full_name"));
}
export async function getSenior(id) {
  return ok(await supabase.from("seniors").select("*").eq("id", id).single());
}
export async function createSenior(senior) {
  return ok(await supabase.from("seniors").insert(senior).select().single());
}
export async function updateSenior(id, patch) {
  return ok(await supabase.from("seniors").update(patch).eq("id", id).select().single());
}
export async function deleteSenior(id) {
  return ok(await supabase.from("seniors").delete().eq("id", id));
}

/* ---------- plans ---------- */
function rowToPlan(r) {
  if (!r) return null;
  return { id: r.id, seniorId: r.senior_id, settings: r.settings, dayPlans: r.day_plans, ...r.meta,
           isCurrent: r.is_current, createdAt: r.created_at, updatedAt: r.updated_at };
}
function planMeta(plan) {
  const { dayPlans, settings, id, seniorId, isCurrent, createdAt, updatedAt, ...meta } = plan;
  return meta;
}
// The working draft: one row per person, updated in place whenever a plan is
// generated, reshuffled or hand-edited. Not a record — see saved plans below.
export async function getCurrentPlan(seniorId) {
  const rows = ok(await supabase.from("plans").select("*").eq("senior_id", seniorId)
    .order("created_at", { ascending: false }).limit(1));
  return rowToPlan(rows[0]);
}
export async function createPlan(seniorId, plan, settings) {
  return rowToPlan(ok(await supabase.from("plans").insert({
    senior_id: seniorId, settings, day_plans: plan.dayPlans, meta: planMeta(plan),
  }).select().single()));
}
export async function updatePlan(plan) {
  return rowToPlan(ok(await supabase.from("plans").update({
    day_plans: plan.dayPlans, settings: plan.settings, meta: planMeta(plan), updated_at: new Date().toISOString(),
  }).eq("id", plan.id).select().single()));
}

/* ---------- saved plans ---------- */
// Frozen, date-stamped copies made only by "Save plan". The database fills in
// who saved it and when, and doesn't allow them to be edited afterwards.
function rowToSaved(r) {
  if (!r) return null;
  return { id: r.id, seniorId: r.senior_id, sourcePlanId: r.source_plan_id, settings: r.settings, dayPlans: r.day_plans,
           ...(r.meta || {}), note: r.note, savedAt: r.saved_at, savedByName: r.saved_by_name, isSavedCopy: true };
}
export async function listSavedPlans(seniorId) {
  return ok(await supabase.from("saved_plans").select("id, saved_at, saved_by_name, note, settings")
    .eq("senior_id", seniorId).order("saved_at", { ascending: false })).map((r) => ({
      id: r.id, savedAt: r.saved_at, savedByName: r.saved_by_name, note: r.note, settings: r.settings }));
}
export async function getSavedPlan(id) {
  return rowToSaved(ok(await supabase.from("saved_plans").select("*").eq("id", id).single()));
}
export async function savePlan(seniorId, plan, note) {
  const { savedAsId, savedAt, edited, ...meta } = planMeta(plan);
  return rowToSaved(ok(await supabase.from("saved_plans").insert({
    senior_id: seniorId, source_plan_id: plan.id || null, settings: plan.settings, day_plans: plan.dayPlans,
    meta, note: note || null,
  }).select().single()));
}
export async function deleteSavedPlan(id) {
  return ok(await supabase.from("saved_plans").delete().eq("id", id));
}

/* ---------- sessions ---------- */
export async function listSessions(seniorId) {
  return ok(await supabase.from("sessions").select("*").eq("senior_id", seniorId)
    .order("session_date", { ascending: false }).order("created_at", { ascending: false }));
}
export async function createSession(s) {
  return ok(await supabase.from("sessions").insert(s).select().single());
}
export async function deleteSession(id) {
  return ok(await supabase.from("sessions").delete().eq("id", id));
}

/* ---------- admin exports ---------- */
export async function exportAll() {
  const [seniors, sessions, profiles, plans, savedPlans] = await Promise.all([
    supabase.from("seniors").select("*").order("full_name").then(ok),
    supabase.from("sessions").select("*").order("session_date").then(ok),
    supabase.from("profiles").select("id, full_name, email, phone, role, status, created_at").then(ok),
    supabase.from("plans").select("id, senior_id, created_at, is_current, settings").order("created_at").then(ok),
    supabase.from("saved_plans").select("id, senior_id, saved_at, saved_by_name, note, settings, day_plans").order("saved_at").then(ok),
  ]);
  return { seniors, sessions, profiles, plans, savedPlans };
}

/* ---------- exercise library ---------- */
// Falls back to the starter library bundled with the app until an admin
// publishes it to the database (Library tab → "Publish starter library").
export async function listExercises() {
  const rows = ok(await supabase.from("exercises").select("id, data, sort_order").order("sort_order"));
  if (!rows.length) return { exercises: SEED_EXERCISES, fromDb: false };
  return { exercises: rows.map((r) => r.data), fromDb: true };
}
export async function upsertExercises(list, allIds) {
  if (!list.length) return;
  const order = allIds || list.map((e) => e.id);
  const rows = list.map((e) => ({ id: e.id, data: e, sort_order: Math.max(0, order.indexOf(e.id)), updated_at: new Date().toISOString() }));
  for (let i = 0; i < rows.length; i += 50) ok(await supabase.from("exercises").upsert(rows.slice(i, i + 50)));
}
export async function publishStarterLibrary() {
  await upsertExercises(SEED_EXERCISES, SEED_EXERCISES.map((e) => e.id));
}
export async function uploadExerciseImage(file, exId) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = `${exId}-${Date.now()}.${ext}`;
  ok(await supabase.storage.from("exercise-images").upload(path, file, { upsert: true, contentType: file.type }));
  return supabase.storage.from("exercise-images").getPublicUrl(path).data.publicUrl;
}
