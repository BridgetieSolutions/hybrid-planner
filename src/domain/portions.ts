/** Suggested amounts for the foods picked on a day, from body metrics and that day's training. Pure. */
import { estLiftMinutes } from "./program";
import { proteinRange } from "./body";
import { isRun } from "./engine";
import { factsFor, stepOf } from "./nutrition";
import type { Amount, AmountUnit, DayPicks, DayPlan, Food, FoodFacts, Level, Macro, PortionSize, Profile, Session } from "./types";

/** Every threshold for portions. */
export const PORTION_RULES = {
  dailyLife: 1.4, // resting energy x this covers a mostly seated day
  runKcalPerKgKm: 1, liftKcalPerKgMin: 0.058, defaultLiftMinutes: 50,
  fatShare: 0.28, // of the day's energy
  minFatPerKg: 0.6,
  /** g per kg. Bounds sit inside the published 3-5 (easy) to 6-10 (hard) range for athletes. */
  carbsPerKg: { min: 2.5, max: 8 },
  longRunTomorrowPerKg: 0.5,
  size: { smaller: 0.88, standard: 1, larger: 1.12 } as Record<PortionSize, number>,
  /** Carb and fat share by level. Protein is spread more evenly. */
  weight: { Light: 1, "Light-Moderate": 1.5, Moderate: 2, "Moderate-High": 3, High: 4 } as Record<Level, number>,
  proteinWeight: { Light: 1.5, "Light-Moderate": 1.75, Moderate: 2, "Moderate-High": 2.5, High: 3 } as Record<Level, number>,
  /** Most one meal should carry, g per kg, so portions stay things people actually eat. */
  carbCap: { Light: 0.5, "Light-Moderate": 0.75, Moderate: 0.9, "Moderate-High": 1.1, High: 1.3 } as Record<Level, number>,
  preRunCarbCap: 0.7,
  /** Protein per meal: at least 0.25 g per kg, the per-meal dose the ISSN recommends. */
  proteinPerMeal: { min: 0.25, max: 0.55 },
  fatCap: { Light: 0.12, "Light-Moderate": 0.18, Moderate: 0.25, "Moderate-High": 0.3, High: 0.35 } as Record<Level, number>,
  showGapFrom: 40, // grams of carbs
  /** Cups of greens by level; raw leaves count half. */
  greens: { Light: 0.5, "Light-Moderate": 1, Moderate: 1, "Moderate-High": 1.5, High: 1.5 } as Record<Level, number>,
};

export interface DayTargets { carbs: number; protein: number; fat: number; kg: number }
export interface Portions { amounts: Record<string, Record<string, Amount>>; /** Grams the day needs beyond these meals. */ gap: { carbs: number; fat: number } }

export function dayTargets(p: Profile, today: Session[], tomorrow: Session[], size: PortionSize = "standard"): DayTargets {
  const R = PORTION_RULES;
  const kg = p.weightLb / 2.2046;
  const cap = p.sex === "male" ? 25 : 33;
  const refKg = p.bodyFat && p.bodyFat > cap ? (kg * (1 - p.bodyFat / 100)) / (1 - cap / 100) : kg;
  // Lean mass (Katch-McArdle) when body fat is known, otherwise Mifflin-St Jeor.
  const rest = p.bodyFat ? 370 + 21.6 * kg * (1 - p.bodyFat / 100) : 10 * kg + 6.25 * p.heightIn * 2.54 - 5 * p.age + (p.sex === "male" ? 5 : -161);
  let move = 0;
  for (const s of today) {
    if (isRun(s)) move += (s.miles ?? 0) * 1.609 * kg * R.runKcalPerKgKm;
    else if (s.type !== "mobility") move += (s.items?.length ? Math.min(90, estLiftMinutes(s.items)) : R.defaultLiftMinutes) * kg * R.liftKcalPerKgMin;
  }
  const energy = Math.max(rest * 1.2, (rest * R.dailyLife + move) * R.size[size]);
  const [lo, hi] = proteinRange(p);
  const protein = (lo + hi) / 2;
  const fat = Math.max(refKg * R.minFatPerKg, (energy * R.fatShare) / 9);
  let carbs = (energy - protein * 4 - fat * 9) / 4;
  if (tomorrow.some((s) => s.type === "long")) carbs += refKg * R.longRunTomorrowPerKg;
  carbs = Math.min(refKg * R.carbsPerKg.max, Math.max(refKg * R.carbsPerKg.min, carbs));
  return { carbs: Math.round(carbs), protein: Math.round(protein), fat: Math.round(fat), kg: refKg };
}

const round = (n: number, f: FoodFacts) => { const st = stepOf(f); return Math.min(f.max ?? Infinity, Math.max(st, Math.round(n / st) * st)); };
const MAIN: Record<Macro, "carbs" | "protein" | "fat" | null> = { quick: "carbs", complex: "carbs", protein: "protein", fat: "fat", greens: null, electrolytes: null };

/** slot key -> food id -> suggested amount. Foods without nutrition numbers are left out. */
export function suggestPortions(plan: DayPlan, picks: DayPicks, foods: Food[], t: DayTargets): Portions {
  const R = PORTION_RULES;
  const byId = new Map(foods.map((f) => [f.id, f]));
  const slots = plan.windows.flatMap((w) => w.slots);
  const w = (m: "carbs" | "protein" | "fat", l?: Level) => (m === "protein" ? R.proteinWeight : R.weight)[l ?? "Moderate"];
  const kind = (s: (typeof slots)[number]) => MAIN[s.macros[0]];
  const sum = { carbs: 0, protein: 0, fat: 0 };
  for (const s of slots) { const k = kind(s); if (k) sum[k] += w(k, s.level); }

  const chosen = slots.flatMap((s) => { const list = (picks[s.key] ?? []).map((p) => byId.get(p.foodId)).filter((f): f is Food => !!f); return list.map((food) => ({ s, food, facts: factsFor(food), n: list.length })); });
  const amount = new Map<(typeof chosen)[number], number>();
  const total = (m: "carbs" | "protein" | "fat", skip: "carbs" | "protein" | "fat") => { let g = 0; for (const [c, n] of amount) if (kind(c.s) !== skip) g += n * c.facts![m]; return g; };

  for (const c of chosen) {
    if (!c.facts) continue;
    const k = kind(c.s);
    if (k) continue;
    if (c.food.macro === "electrolytes") { amount.set(c, 1); continue; }
    const cups = R.greens[c.s.level ?? "Moderate"] / c.n;
    amount.set(c, round(c.facts.unit === "cup" ? cups * ((c.facts.grams ?? 150) < 60 ? 2 : 1) : cups, c.facts));
  }
  /** Grams of its main macro a slot should bring. */
  const share = (s: (typeof slots)[number], k: "carbs" | "protein" | "fat", left: number) => {
    const g = (left * w(k, s.level)) / sum[k], level = s.level ?? "Moderate";
    if (k === "protein") return Math.min(R.proteinPerMeal.max * t.kg, Math.max(R.proteinPerMeal.min * t.kg, g));
    return Math.min(g, t.kg * (k === "fat" ? R.fatCap[level] : s.key.startsWith("preRun") ? R.preRunCarbCap : R.carbCap[level]));
  };
  // Carbs first, then protein, then fat: each takes off what the other foods already bring. Twice, so they settle.
  for (let pass = 0; pass < 2; pass++)
    for (const k of ["carbs", "protein", "fat"] as const) {
      const left = Math.max(t[k] * 0.4, t[k] - total(k, k));
      for (const c of chosen) if (c.facts && kind(c.s) === k && c.facts[k] > 0) amount.set(c, round(share(c.s, k, left) / c.n / c.facts[k], c.facts));
    }
  const out: Record<string, Record<string, Amount>> = {};
  const got = { carbs: 0, fat: 0 };
  for (const [c, n] of amount) { (out[c.s.key] ??= {})[c.food.id] = { n: Math.round(n * 100) / 100, unit: c.facts!.unit }; got.carbs += n * c.facts!.carbs; got.fat += n * c.facts!.fat; }
  // Slots still open are assumed to get their share, so the gap isn't inflated while the day is half planned.
  for (const s of slots) { const k = kind(s); if ((k === "carbs" || k === "fat") && !chosen.some((c) => c.s === s && c.facts)) got[k] += share(s, k, t[k]); }
  return { amounts: out, gap: { carbs: Math.max(0, Math.round(t.carbs - got.carbs)), fat: Math.max(0, Math.round(t.fat - got.fat)) } };
}

/** The same portion in the unit someone prefers. Undefined when there's no fair conversion. */
export function inUnit(a: Amount, unit: AmountUnit, facts: FoodFacts): Amount | undefined {
  if (a.unit === unit) return a;
  if (!facts.grams) return undefined;
  const g = a.n * facts.grams;
  if (unit === "g") return { n: Math.max(5, Math.round(g / 5) * 5), unit };
  if (unit === "oz") return { n: Math.max(0.5, Math.round((g / 28.35) * 2) / 2), unit };
  return undefined;
}
