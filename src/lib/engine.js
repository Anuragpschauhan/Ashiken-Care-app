/* =========================================================================
   Planning engine — carried over unchanged from the single-file
   Ashiken Exercise Calculator (Final Version). Pure functions only: the
   tier rules, care-precaution exclusions, and plan generation.
   ========================================================================= */

// Short, readable form of a link for printed pages (e.g. "youtube.com/shorts/abc123").
export function displayUrl(u) {
  return String(u || "").replace(/^https?:\/\/(www\.)?/, "");
}
export const TIER_RANK = { Beginner: 0, Medium: 1, Advanced: 2, AdvancedPlus: 3 };
export const LEVEL_NATIVE_TIER_RANKS = { Beginner: [0], Intermediate: [1], Advanced: [2, 3] };
export const LEVELS = ["Beginner", "Intermediate", "Advanced"];

// Highest tier rank considered "appropriate" for this level — used to scope
// the Focus section so a Beginner plan only ever offers Beginner-tier
// candidates, Intermediate offers Beginner+Medium, and Advanced offers
// everything up to Advanced+.
export function maxTierRankForLevel(level) {
  return Math.max(...LEVEL_NATIVE_TIER_RANKS[level]);
}

// "Beginner" has its own warm-up bucket; Intermediate and Advanced share
// the single "IA" bucket so the set (and count) never changes between them.
export function warmupBucketFor(level) {
  return level === "Beginner" ? "Beginner" : "IA";
}

export function isEligibleForMainAuto(ex, level) {
  if (ex.type === "Warm-up") return false;
  const nativeRanks = LEVEL_NATIVE_TIER_RANKS[level];
  const exRank = TIER_RANK[ex.tier];
  if (nativeRanks.includes(exRank)) return true; // fits this level natively
  const maxNativeRank = Math.max(...nativeRanks);
  if (exRank < maxNativeRank) return !!ex.progressable; // lower tier: only if it can be scaled up
  return false; // higher tier never appears below its native level
}

export function isEligibleForMain(ex, level) {
  if ((ex.forceExcludeMain || []).includes(level)) return false;
  if ((ex.forceIncludeMain || []).includes(level)) return true;
  return isEligibleForMainAuto(ex, level);
}

export function isEligibleForWarmupAuto(ex, level) {
  const bucket = warmupBucketFor(level);
  if (ex.type === "Warm-up") {
    const maxRank = bucket === "Beginner" ? TIER_RANK.Beginner : TIER_RANK.Medium;
    return TIER_RANK[ex.tier] <= maxRank;
  }
  // Hand-picked gentle exercises that pad out the shared Intermediate/
  // Advanced warm-up pool — never used for Beginner's own warm-up.
  return bucket === "IA" && !!ex.warmupSupplement;
}

export function isEligibleForWarmup(ex, level) {
  const bucket = warmupBucketFor(level);
  if ((ex.forceExcludeWarmup || []).includes(bucket)) return false;
  if ((ex.forceIncludeWarmup || []).includes(bucket)) return true;
  return isEligibleForWarmupAuto(ex, level);
}

export const REGION_COLOR = {
  // Lower Body and Core use the Ashiken brand teal and orange.
  "Lower Body": { bg: "#E3F3F5", text: "#0B6570", ring: "#A9D9DF", solid: "#149CAC" },
  "Upper Body": { bg: "#E9F0F6", text: "#3A5D78", ring: "#BFD6E6", solid: "#547C99" },
  "Core": { bg: "#FEF3E2", text: "#8A5300", ring: "#F5CD8E", solid: "#F8A424" },
};
export const WARMUP_COLOR = { bg: "#FBF6DE", text: "#8A7A1E", ring: "#EDE2A6", solid: "#B5A22E" };
export const TIER_COLOR = {
  Beginner: { bg: "#EAF2EA", text: "#3F6B48", ring: "#BBD6BE" },
  Medium: { bg: "#FBF0E3", text: "#8A5A22", ring: "#EBCFA6" },
  Advanced: { bg: "#F1E5E5", text: "#8A3F3F", ring: "#E3BFBF" },
  AdvancedPlus: { bg: "#F1EBF4", text: "#5F4B75", ring: "#D9C7E3" },
};
export function colorFor(ex) {
  if (ex.type === "Warm-up") return WARMUP_COLOR;
  return REGION_COLOR[ex.bodyRegion] || REGION_COLOR["Core"];
}

/* =========================================================================
   1. CARE PRECAUTIONS — checkbox conditions that PERMANENTLY exclude any
      matching exercise from every generated plan, regardless of level.
   ========================================================================= */
export const CONDITIONS = [
  { id: "knee", label: "Knee problem / replacement", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("knee") || ex.contraindications.some((c) => /knee/i.test(c)) },
  { id: "hip", label: "Hip problem / replacement", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("hip") || ex.contraindications.some((c) => /hip/i.test(c)) },
  { id: "ankle", label: "Ankle / foot problem", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("ankle") || ex.contraindications.some((c) => /ankle|foot/i.test(c)) },
  { id: "shoulder", label: "Shoulder problem / replacement", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("shoulder") || ex.contraindications.some((c) => /shoulder/i.test(c)) },
  { id: "elbow", label: "Elbow problem", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("elbow") || ex.contraindications.some((c) => /elbow/i.test(c)) },
  { id: "wrist", label: "Wrist problem", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("wrist") || ex.contraindications.some((c) => /wrist/i.test(c)) },
  { id: "neck", label: "Neck / cervical problem", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("neck") || ex.contraindications.some((c) => /neck|cervical/i.test(c)) },
  { id: "spine", label: "Lower back / spine condition (disc, sciatica, recent surgery)", group: "Joint & medical conditions",
    test: (ex) => ex.jointStress.includes("spine") || ex.contraindications.some((c) => /back|disc|sciatica|spine|abdominal surgery/i.test(c)) },
  { id: "osteoporosis", label: "Osteoporosis", group: "Joint & medical conditions",
    test: (ex) => ex.contraindications.some((c) => /osteoporosis/i.test(c)) },
  { id: "leg-amputation", label: "Lower-limb amputation / prosthesis", group: "Limb differences",
    test: (ex) => ex.limbsRequired.includes("both_legs") },
  { id: "arm-amputation", label: "Upper-limb amputation / prosthesis", group: "Limb differences",
    test: (ex) => ex.limbsRequired.includes("both_arms") },
];

export function exclusionReasons(ex, activeConditionIds) {
  return CONDITIONS.filter((c) => activeConditionIds.includes(c.id) && c.test(ex)).map((c) => c.label);
}

/* =========================================================================
   2. PLANNING ENGINE
   ========================================================================= */
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function orderMain(lowerPick, otherPick) {
  const upper = otherPick.filter((e) => e.bodyRegion === "Upper Body");
  const core = otherPick.filter((e) => e.bodyRegion === "Core");
  const rest = otherPick.filter((e) => e.bodyRegion !== "Upper Body" && e.bodyRegion !== "Core");
  return [...lowerPick, ...upper, ...core, ...rest];
}

export function warmupPool(exercises, settings) {
  const safe = exercises.filter((e) => exclusionReasons(e, settings.activeConditionIds).length === 0);
  return safe.filter((e) => isEligibleForWarmup(e, settings.level));
}

export function mainPool(exercises, settings) {
  const safe = exercises.filter((e) => exclusionReasons(e, settings.activeConditionIds).length === 0);
  return safe.filter((e) => isEligibleForMain(e, settings.level));
}

// Exercises that a currently-ticked care precaution is hiding — the raw
// material for the manually-curated "Focus" section (never auto-added).
// Scoped to this level's own tier and below (e.g. a Beginner plan only ever
// offers Beginner-tier candidates; Advanced offers Beginner/Medium/Advanced)
// so a Beginner plan is never handed an Advanced-tier suggestion here.
export function excludedPool(exercises, settings) {
  const maxRank = maxTierRankForLevel(settings.level);
  return exercises.filter(
    (e) => exclusionReasons(e, settings.activeConditionIds).length > 0 && TIER_RANK[e.tier] <= maxRank
  );
}

// Split a pool into tier-priority buckets for this level, native tier
// first, so plan generation reaches for a Beginner-tier exercise only when
// the level's own (and next-closest) tier can't fill the quota — e.g. an
// Advanced plan should read as Advanced, not a re-skin of the Beginner one.
export function tierBucketsForLevel(pool, level) {
  const rankOrder = level === "Beginner" ? [[0]] : level === "Intermediate" ? [[1], [0]] : [[2, 3], [1], [0]];
  const used = new Set();
  const buckets = rankOrder.map((ranks) => {
    const items = pool.filter((e) => !used.has(e.id) && ranks.includes(TIER_RANK[e.tier]));
    items.forEach((e) => used.add(e.id));
    return items;
  });
  buckets.push(pool.filter((e) => !used.has(e.id))); // catch-all (e.g. a manually forced-in exercise)
  return buckets;
}

// Build one "cycler" per tier-priority bucket: a shuffled list plus a
// rotation cursor. A cycler can be drawn from over and over across days —
// once it wraps past the end it reshuffles-by-position (via modulo), so
// repeats are spread out rather than replaying an identical set every day.
export function makeTierCyclers(pool, level) {
  return tierBucketsForLevel(pool, level)
    .map(shuffle)
    .map((items) => ({ items, pos: 0 }));
}

// Take up to n items from ONE cycler, never repeating within this single
// call (only possible when the bucket has fewer than n items, in which
// case every item in it is used once and the caller must look elsewhere).
export function cycleTake(cycler, n) {
  const { items } = cycler;
  if (items.length === 0 || n <= 0) return [];
  const take = Math.min(n, items.length);
  const picked = [];
  let pos = cycler.pos;
  for (let i = 0; i < take; i++) {
    picked.push(items[pos % items.length]);
    pos++;
  }
  cycler.pos = pos % items.length;
  return picked;
}

// Fill a single day's quota from tier-priority cyclers, highest tier first.
// Crucially, each day re-asks the SAME cyclers for up to n items rather
// than a shared pool that only ever gets consumed once across the whole
// plan — so as long as a tier's own supply is big enough to cover a single
// day's target, every day draws entirely from that tier (repeating across
// days as the rotation wraps) instead of ever spilling into a lower tier
// just because earlier days already used those particular exercises. A
// lower tier is only touched when the higher tier's total supply is too
// small to cover even one day's worth on its own.
export function takeTiered(cyclers, n) {
  const picked = [];
  for (const cycler of cyclers) {
    if (picked.length >= n) break;
    picked.push(...cycleTake(cycler, n - picked.length));
  }
  return picked;
}

export const REPEAT_WARNING = "This level's own tier doesn't have enough unique exercises to fill every day of the rotation without repeats, so some exercises appear more than once across the cycle — that's expected, and preferred over padding the plan with lower-tier exercises just for variety.";

// Last-resort top-up for the rare case where a whole region's eligible pool
// (every tier combined) is smaller than a single day's target — nothing
// left to reach for but a repeat within that same day.
export function takeTieredWithTopUp(cyclers, fullPool, n) {
  const picked = takeTiered(cyclers, n);
  if (picked.length < n && fullPool.length > 0) {
    const extra = shuffle(fullPool);
    let i = 0;
    while (picked.length < n) {
      picked.push(extra[i % extra.length]);
      i++;
    }
  }
  return picked;
}

// True if the same exercise id appears more than once across every day's
// `key` list (e.g. "main" or "warmup") — the plan-wide signal for whether
// the rotation had to repeat anything, regardless of which tier it came from.
export function hasRepeatsAcrossDays(dayPlans, key) {
  const seen = new Set();
  for (const d of dayPlans) {
    for (const e of d[key]) {
      if (seen.has(e.id)) return true;
      seen.add(e.id);
    }
  }
  return false;
}

export function generatePlan(exercises, opts) {
  const { days, lowerPct, exercisesPerDay, warmupPerDay, activeConditionIds, level } = opts;

  const safe = exercises.filter((e) => exclusionReasons(e, activeConditionIds).length === 0);
  const excludedCount = exercises.length - safe.length;

  const warmupPoolFull = warmupPool(exercises, opts);
  const mainPoolFull = mainPool(exercises, opts);
  const lowerPoolFull = mainPoolFull.filter((e) => e.bodyRegion === "Lower Body");
  const otherPoolFull = mainPoolFull.filter((e) => e.bodyRegion !== "Lower Body");

  const lowerTarget = Math.round(exercisesPerDay * (lowerPct / 100));
  const otherTarget = Math.max(0, exercisesPerDay - lowerTarget);

  let wp = shuffle(warmupPoolFull);
  const lowerCyclers = makeTierCyclers(lowerPoolFull, level);
  const otherCyclers = makeTierCyclers(otherPoolFull, level);

  const dayPlans = [];
  for (let d = 0; d < days; d++) {
    let warmupPick = wp.splice(0, warmupPerDay);
    if (warmupPick.length < warmupPerDay && warmupPoolFull.length > 0) {
      const need = warmupPerDay - warmupPick.length;
      warmupPick = [...warmupPick, ...shuffle(warmupPoolFull).slice(0, need)];
    }
    const lowerPick = takeTieredWithTopUp(lowerCyclers, lowerPoolFull, lowerTarget);
    const otherPick = takeTieredWithTopUp(otherCyclers, otherPoolFull, otherTarget);
    dayPlans.push({ warmup: warmupPick, main: orderMain(lowerPick, otherPick), focus: [] });
  }

  const warning =
    hasRepeatsAcrossDays(dayPlans, "warmup") || hasRepeatsAcrossDays(dayPlans, "main") ? REPEAT_WARNING : null;

  return {
    dayPlans, warning, excludedCount,
    lowerTarget, otherTarget,
    warmupPoolSize: warmupPoolFull.length, lowerPoolSize: lowerPoolFull.length, otherPoolSize: otherPoolFull.length,
  };
}

export function doseDefaultsFor(level) {
  if (level === "Beginner") return { sets: 2, reps: "8-10", hold: 20 };
  if (level === "Intermediate") return { sets: 2, reps: "10-12", hold: 25 };
  return { sets: 3, reps: "12-15", hold: 30 };
}

export function slug(name) {
  return "custom-" + name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") + "-" + Math.random().toString(36).slice(2, 7);
}

export function usedIdsInDay(day) {
  return new Set([...day.warmup, ...day.main, ...(day.focus || [])].map((e) => e.id));
}

// Suggestions for replacing `ex`, drawn from a pool already scoped to the
// right section (warm-up pool or main pool): prefer the same body region +
// same exercise type (the same kind of exercise being replaced); fall back
// to the same body region, then to anything else in that section's pool.
export function swapCandidates(pool, ex, usedIds) {
  const notUsed = (c) => !usedIds.has(c.id) && c.id !== ex.id;
  const sameTypeRegion = pool.filter((c) => notUsed(c) && c.bodyRegion === ex.bodyRegion && c.type === ex.type);
  if (sameTypeRegion.length >= 4) return sameTypeRegion;
  const sameRegion = pool.filter((c) => notUsed(c) && c.bodyRegion === ex.bodyRegion);
  if (sameRegion.length >= 4) return sameRegion;
  return pool.filter(notUsed);
}

export function addCandidates(pool, usedIds) {
  return pool.filter((c) => !usedIds.has(c.id));
}
