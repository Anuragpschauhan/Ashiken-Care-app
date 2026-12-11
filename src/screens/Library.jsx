/* Exercise library + Levels — shared across the whole team.
   Everyone can browse; only admins can add/edit exercises or change the
   level pools (the database refuses edits from anyone else). */
import React, { useMemo, useState } from "react";
import { isEligibleForMain, isEligibleForWarmup, warmupBucketFor } from "../lib/engine.js";
import { ExerciseRow, ExercisePicker } from "../components/planner.jsx";
import { Plus, X } from "lucide-react";
import { SectionCard, Button, Notice, PageTitle, ErrorBox } from "../components/ui.jsx";
import * as api from "../lib/api.js";

function slug(name) {
  return "custom-" + name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Math.random().toString(36).slice(2, 7);
}

function exerciseToFormState(ex) {
  if (!ex) {
    return { name: "", bodyRegion: "Lower Body", type: "Strength", tier: "Beginner", progressable: false,
      primaryMuscles: "", equipment: "", contraindications: "", jointStress: [], limbsRequired: [], cue: "", image: null, videoUrl: "" };
  }
  const cue = (ex.levels && ex.levels.Beginner && ex.levels.Beginner.cue) || "";
  return {
    name: ex.name, bodyRegion: ex.bodyRegion, type: ex.type, tier: ex.tier, progressable: !!ex.progressable,
    primaryMuscles: (ex.primaryMuscles || []).join(", "), equipment: (ex.equipment || []).join(", "),
    contraindications: (ex.contraindications || []).join(", "),
    jointStress: ex.jointStress || [], limbsRequired: ex.limbsRequired || [],
    cue, image: ex.image || null, videoUrl: ex.videoUrl || "",
  };
}

function ExerciseForm({ mode = "add", initial, onSave, onCancel }) {
  const [f, setF] = useState(() => exerciseToFormState(initial));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const id = useMemo(() => (mode === "edit" && initial ? initial.id : null), [mode, initial]);
  const jointOptions = ["knee", "hip", "ankle", "spine", "shoulder", "elbow", "wrist", "neck"];
  const toggleJoint = (j) => setF((p) => ({ ...p, jointStress: p.jointStress.includes(j) ? p.jointStress.filter((x) => x !== j) : [...p.jointStress, j] }));
  const toggleLimb = (l) => setF((p) => ({ ...p, limbsRequired: p.limbsRequired.includes(l) ? p.limbsRequired.filter((x) => x !== l) : [...p.limbsRequired, l] }));
  const inp = "px-3 py-2.5 text-sm";

  const handleImage = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true); setError(null);
    try {
      const url = await api.uploadExerciseImage(file, id || "new");
      setF((p) => ({ ...p, image: url }));
    } catch (err) { setError(err); }
    setUploading(false);
  };

  const submit = () => {
    if (!f.name.trim()) { setError("Give the exercise a name."); return; }
    const prevLevels = initial && initial.levels;
    const cueObj = { dose: "As prescribed by coach", cue: f.cue, minutes: 2 };
    // Keep per-level instructions an exercise already had; only replace if the text was edited.
    const sameCue = prevLevels && prevLevels.Beginner && prevLevels.Beginner.cue === f.cue;
    onSave({
      ...(initial || {}),
      id: id || slug(f.name),
      name: f.name.trim(), bodyRegion: f.bodyRegion, type: f.type, image: f.image, videoUrl: f.videoUrl.trim() || null, tier: f.tier,
      progressable: f.type === "Warm-up" ? false : f.progressable,
      primaryMuscles: f.primaryMuscles.split(",").map((s) => s.trim()).filter(Boolean),
      secondaryMuscles: (initial && initial.secondaryMuscles) || [],
      equipment: f.equipment.split(",").map((s) => s.trim()).filter(Boolean),
      contraindications: f.contraindications.split(",").map((s) => s.trim()).filter(Boolean),
      jointStress: f.jointStress, limbsRequired: f.limbsRequired, generalSafety: (initial && initial.generalSafety) || [],
      source: (initial && initial.source) || "Custom",
      levels: sameCue ? prevLevels : { Beginner: cueObj, Intermediate: cueObj, Advanced: cueObj },
      warmupSupplement: (initial && initial.warmupSupplement) || false,
      forceIncludeMain: (initial && initial.forceIncludeMain) || [],
      forceExcludeMain: (initial && initial.forceExcludeMain) || [],
      forceIncludeWarmup: (initial && initial.forceIncludeWarmup) || [],
      forceExcludeWarmup: (initial && initial.forceExcludeWarmup) || [],
    });
  };

  return (
    <SectionCard title={mode === "edit" ? "Edit exercise" : "Add a new exercise"} className="border-brand/30">
      <div className="grid sm:grid-cols-2 gap-3">
        <input placeholder="Exercise name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inp + " sm:col-span-2"} />
        <select value={f.bodyRegion} onChange={(e) => setF({ ...f, bodyRegion: e.target.value })} className={inp}>
          {["Lower Body", "Upper Body", "Core"].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className={inp}>
          {["Strength", "Flexibility", "Balance", "Mobility", "Agility", "Warm-up"].map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value })} className={inp}>
          <option value="Beginner">Beginner (native level)</option>
          <option value="Medium">Medium (native level)</option>
          <option value="Advanced">Advanced (native level)</option>
          <option value="AdvancedPlus">Advanced+ (native level)</option>
        </select>
        <input placeholder="Primary muscles (comma-separated)" value={f.primaryMuscles} onChange={(e) => setF({ ...f, primaryMuscles: e.target.value })} className={inp} />
        <input placeholder="Equipment (comma-separated)" value={f.equipment} onChange={(e) => setF({ ...f, equipment: e.target.value })} className={inp} />
        <input placeholder="Text contraindications (comma-separated, e.g. Osteoporosis)" value={f.contraindications} onChange={(e) => setF({ ...f, contraindications: e.target.value })} className={inp + " sm:col-span-2"} />
      </div>
      {f.type !== "Warm-up" && (
        <label className="flex items-start gap-2 text-xs text-neutral-600 mt-3 bg-neutral-50 border border-neutral-200 rounded-lg p-2.5">
          <input type="checkbox" checked={f.progressable} onChange={(e) => setF({ ...f, progressable: e.target.checked })} className="mt-0.5" />
          <span><span className="font-medium text-neutral-700">Can be progressed to higher levels</span> — only if weight, hold-time, or reps can genuinely be increased. If checked, it's also offered above its native tier ({f.tier}).</span>
        </label>
      )}
      <div className="grid sm:grid-cols-2 gap-4 mt-3">
        <div>
          <div className="text-xs font-medium text-neutral-500 mb-1.5">Schematic / photo</div>
          <div className="flex items-center gap-3">
            {f.image ? <img src={f.image} alt="" className="h-16 w-auto max-w-24 object-contain bg-neutral-50 rounded-lg border border-neutral-200" />
              : <div className="w-16 h-16 rounded-lg border border-dashed border-neutral-300 flex items-center justify-center text-[10px] text-neutral-400">No image</div>}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs px-3 py-2 rounded-lg border border-neutral-300 text-neutral-600 cursor-pointer text-center">
                {uploading ? "Uploading…" : "Upload image"}
                <input type="file" accept="image/*" onChange={handleImage} className="hidden" disabled={uploading} />
              </label>
              {f.image && <button type="button" onClick={() => setF((p) => ({ ...p, image: null }))} className="text-xs text-red-600">Remove image</button>}
            </div>
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="text-xs font-medium text-neutral-500">YouTube / video link</span>
          <input placeholder="https://youtube.com/watch?v=…" value={f.videoUrl} onChange={(e) => setF({ ...f, videoUrl: e.target.value })} className={inp} />
        </label>
      </div>
      <div className="grid sm:grid-cols-2 gap-4 mt-3">
        <div>
          <div className="text-xs font-medium text-neutral-500 mb-1.5">Joints this exercise loads (used by precaution checks)</div>
          <div className="flex flex-wrap gap-2">
            {jointOptions.map((j) => (
              <button key={j} type="button" onClick={() => toggleJoint(j)}
                className={"text-xs px-2.5 py-1.5 rounded-full border " + (f.jointStress.includes(j) ? "bg-neutral-800 text-white border-neutral-800" : "border-neutral-300 text-neutral-600")}>{j}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-neutral-500 mb-1.5">Limb requirements (amputation/prosthesis checks)</div>
          {[["both_legs", "Requires both legs"], ["both_arms", "Requires both arms"]].map(([lid, label]) => (
            <label key={lid} className="flex items-center gap-2 text-xs text-neutral-600 py-1">
              <input type="checkbox" checked={f.limbsRequired.includes(lid)} onChange={() => toggleLimb(lid)} />{label}
            </label>
          ))}
        </div>
      </div>
      <textarea placeholder="Instructions / cue" value={f.cue} onChange={(e) => setF({ ...f, cue: e.target.value })} rows={3} className="w-full mt-3 px-3 py-2 text-sm" />
      <div className="mt-3"><ErrorBox error={error} onClose={() => setError(null)} /></div>
      <div className="flex justify-end gap-2 mt-3">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button onClick={submit} disabled={uploading}>{mode === "edit" ? "Save changes" : "Add to library"}</Button>
      </div>
    </SectionCard>
  );
}

export function LibraryScreen({ exercises, fromDb, isAdmin, onSave, onPublish }) {
  const [query, setQuery] = useState("");
  const [regionFilter, setRegionFilter] = useState("All");
  const [tierFilter, setTierFilter] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const canEdit = isAdmin && fromDb;

  const filtered = useMemo(() => exercises.filter((e) => {
    if (query && !e.name.toLowerCase().includes(query.toLowerCase())) return false;
    if (regionFilter !== "All" && e.bodyRegion !== regionFilter && !(regionFilter === "Warm-up" && e.type === "Warm-up")) return false;
    if (tierFilter !== "All" && e.tier !== tierFilter) return false;
    return true;
  }), [exercises, query, regionFilter, tierFilter]);

  return (
    <div className="space-y-4">
      <PageTitle kicker="Safe, guided movement" title="Exercise library" subtitle={exercises.length + " exercises" + (isAdmin ? "" : " · managed by the Ashiken team")}
        right={canEdit && <Button onClick={() => { setShowAdd((v) => !v); setEditingId(null); }}>{showAdd ? "Close" : <><Plus size={15} aria-hidden="true" />Add exercise</>}</Button>} />

      {isAdmin && !fromDb && (
        <Notice>
          <div className="font-medium mb-1">The library hasn't been published to the database yet.</div>
          Everyone is currently seeing the 142-exercise starter library built into the app. Publish it once so you can edit exercises and level pools for the whole team.
          <div className="mt-2">
            <Button disabled={publishing} onClick={async () => { setPublishing(true); try { await onPublish(); } finally { setPublishing(false); } }}>
              {publishing ? "Publishing…" : "Publish starter library"}
            </Button>
          </div>
        </Notice>
      )}

      {showAdd && <ExerciseForm mode="add" onSave={async (ex) => { await onSave([ex]); setShowAdd(false); }} onCancel={() => setShowAdd(false)} />}

      <SectionCard>
        <div className="flex flex-wrap gap-2">
          <input placeholder="Search by name…" value={query} onChange={(e) => setQuery(e.target.value)} className="flex-1 min-w-[180px] px-3 py-2.5 text-sm" />
          <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="px-3 py-2.5 text-sm">
            {["All", "Lower Body", "Upper Body", "Core", "Warm-up"].map((r) => <option key={r}>{r}</option>)}
          </select>
          <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className="px-3 py-2.5 text-sm">
            {["All", "Beginner", "Medium", "Advanced", "AdvancedPlus"].map((t) => <option key={t} value={t}>{t === "AdvancedPlus" ? "Advanced+" : t}</option>)}
          </select>
        </div>
      </SectionCard>

      <div className="grid sm:grid-cols-2 gap-2 rounded-3xl bg-panel p-2 sm:p-3">
        {filtered.map((ex) => editingId === ex.id ? (
          <div key={ex.id} className="sm:col-span-2">
            <ExerciseForm mode="edit" initial={ex} onSave={async (u) => { await onSave([u]); setEditingId(null); }} onCancel={() => setEditingId(null)} />
          </div>
        ) : (
          <ExerciseRow key={ex.id} ex={ex} lazy settings={{ level: "Beginner", sets: 2, reps: "8-10", hold: 20 }}
            onEdit={canEdit ? () => { setEditingId(ex.id); setShowAdd(false); } : null} />
        ))}
      </div>
    </div>
  );
}

/* ---------------- Levels (admin) ---------------- */
function toggleOverride(exercises, exId, includeField, excludeField, key, mode) {
  const e = exercises.find((x) => x.id === exId);
  const include = new Set(e[includeField] || []);
  const exclude = new Set(e[excludeField] || []);
  if (mode === "add") { include.add(key); exclude.delete(key); } else { exclude.add(key); include.delete(key); }
  return { ...e, [includeField]: [...include], [excludeField]: [...exclude] };
}

function LevelListEditor({ title, subtitle, list, allExercises, onAdd, onRemove }) {
  const [showPicker, setShowPicker] = useState(false);
  const includedIds = new Set(list.map((e) => e.id));
  const candidates = allExercises.filter((e) => !includedIds.has(e.id));
  const sortedList = [...list].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <SectionCard title={title + " (" + list.length + ")"} subtitle={subtitle}>
      <div className="flex flex-wrap gap-2 mb-3 max-h-64 overflow-y-auto">
        {sortedList.map((ex) => (
          <span key={ex.id} className="inline-flex items-center gap-1.5 text-xs pl-2.5 pr-1.5 py-1 rounded-full border border-neutral-300 bg-neutral-50">
            {ex.name}
            <button onClick={() => onRemove(ex.id)} className="text-neutral-400 hover:text-red-600 px-1" title="Remove from this level" aria-label="Remove from this level"><X size={14} /></button>
          </span>
        ))}
        {sortedList.length === 0 && <p className="text-xs text-neutral-400">Nothing in this pool.</p>}
      </div>
      <button onClick={() => setShowPicker((v) => !v)} className="inline-flex items-center gap-1 text-xs text-brand font-medium py-1">{showPicker ? "Close" : <><Plus size={14} aria-hidden="true" />Add exercise</>}</button>
      {showPicker && <ExercisePicker candidates={candidates} title="Add to this level" onClose={() => setShowPicker(false)} onPick={(c) => { onAdd(c.id); setShowPicker(false); }} />}
    </SectionCard>
  );
}

export function LevelsScreen({ exercises, fromDb, onSave }) {
  const save = (exId, inc, exc, key, mode) => onSave([toggleOverride(exercises, exId, inc, exc, key, mode)]);
  const mainAdd = (lvl) => (id) => save(id, "forceIncludeMain", "forceExcludeMain", lvl, "add");
  const mainRemove = (lvl) => (id) => save(id, "forceIncludeMain", "forceExcludeMain", lvl, "remove");
  const wAdd = (lvl) => (id) => save(id, "forceIncludeWarmup", "forceExcludeWarmup", warmupBucketFor(lvl), "add");
  const wRemove = (lvl) => (id) => save(id, "forceIncludeWarmup", "forceExcludeWarmup", warmupBucketFor(lvl), "remove");
  const pool = (fn, lvl) => exercises.filter((e) => fn(e, lvl));

  if (!fromDb) return (
    <div className="space-y-4">
      <PageTitle kicker="Plan building" title="Levels" />
      <Notice>Publish the starter library first (Library tab) — level changes are saved to it for the whole team.</Notice>
    </div>
  );
  return (
    <div className="space-y-5">
      <PageTitle kicker="Plan building" title="Levels" subtitle="Exactly which exercises are in play at each level. Changes apply to everyone's next plan — Care Coaches and general users." />
      <div>
        <h2 className="text-sm font-semibold text-[#8A7A1E] uppercase tracking-wide mb-2">Warm-ups</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <LevelListEditor title="Beginner" subtitle="Its own pool, native tier only." list={pool(isEligibleForWarmup, "Beginner")} allExercises={exercises} onAdd={wAdd("Beginner")} onRemove={wRemove("Beginner")} />
          <LevelListEditor title="Intermediate & Advanced (shared)" subtitle="One fixed pool used at both levels." list={pool(isEligibleForWarmup, "Intermediate")} allExercises={exercises} onAdd={wAdd("Intermediate")} onRemove={wRemove("Intermediate")} />
        </div>
      </div>
      <div>
        <h2 className="text-sm font-semibold text-brand uppercase tracking-wide mb-2">Main exercises</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {["Beginner", "Intermediate", "Advanced"].map((lvl) => (
            <LevelListEditor key={lvl} title={lvl} list={pool(isEligibleForMain, lvl)} allExercises={exercises} onAdd={mainAdd(lvl)} onRemove={mainRemove(lvl)} />
          ))}
        </div>
      </div>
    </div>
  );
}
