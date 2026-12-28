/** What to put on the bar, from what you actually did. */
import type { Exercise, LiftItem, SetLog } from "./types";

export interface PastLift { date: string; block?: number; item: LiftItem }
const good = (l?: SetLog[]) => (l ?? []).filter((s) => s.done && s.r && s.w !== undefined && s.w > 0);
const step = (ex: Exercise) => (ex.equipment === "gym" && ["squat", "hinge"].includes(ex.pattern) ? 10 : 5);
const r5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Estimated one-rep max (Epley), counting reps left in the tank. */
export const e1rm = (w: number, reps: number, left = 0) => w * (1 + (reps + left) / 30);

/** Lifts where a one-rep max means something. Added weight on pull-ups and machines-free moves is left out. */
export const canMax = (ex: Exercise) =>
  ex.unit === "reps" && (ex.custom || ex.equipment !== "bw") && !ex.id.startsWith("weighted-") && !["reset", "jump", "throw", "cond", "carry", "core"].includes(ex.pattern);
/** Dumbbell pairs are logged as the weight of one dumbbell. */
export const isEach = (ex: Exercise) => ex.equipment === "db" && !/goblet|swing|pullover|suitcase|hip-thrust|overhead-dumbbell-extension|single-arm|leg-curl|calf/.test(ex.id);

export interface KnownMax { w: number; date: string; source: "entered" | "logged" | "related"; from?: string }
/**
 * Rough share of a big lift's max, for lifts nobody has tested. General coaching rules of thumb, cut by 10% on use
 * so the first set is light rather than heavy. Dumbbell values are per dumbbell.
 */
export const RELATED: Record<string, [ref: string, share: number][]> = {
  "close-grip-bench-press": [["barbell-bench-press", 0.9]], "incline-barbell-press": [["barbell-bench-press", 0.8]], "dumbbell-bench-press": [["barbell-bench-press", 0.38]],
  "incline-dumbbell-press": [["barbell-bench-press", 0.32]], "standing-overhead-press": [["barbell-bench-press", 0.6]], "seated-dumbbell-press": [["standing-overhead-press", 0.4], ["barbell-bench-press", 0.25]],
  "front-squat": [["back-squat", 0.8]], "safety-bar-squat": [["back-squat", 0.88]], "trap-bar-deadlift": [["conventional-deadlift", 1], ["back-squat", 1.1]],
  "romanian-deadlift": [["conventional-deadlift", 0.68], ["trap-bar-deadlift", 0.62]], "sumo-deadlift": [["conventional-deadlift", 0.95]], "dumbbell-romanian-deadlift": [["conventional-deadlift", 0.26], ["trap-bar-deadlift", 0.24]],
  "barbell-row": [["conventional-deadlift", 0.45]], "pendlay-row": [["conventional-deadlift", 0.42]], "conventional-deadlift": [["trap-bar-deadlift", 0.92]], "back-squat": [["front-squat", 1.15]],
};
export const RELATED_CUT = 0.9;
const floor5 = (n: number) => Math.max(5, Math.floor(n / 5) * 5);
/** Working weight for a rep target, always rounded down. */
export const fromMax = (max: number, reps: number, left = 2) => floor5(max / (1 + (reps + left) / 30));

/** `past` is newest first, same exercise, before this session. */
export function suggestLoad(item: LiftItem, ex: Exercise, past: PastLift[], block?: number, deload = false, max?: KnownMax): { weight?: number; why: string } {
  const last = past.find((p) => good(p.item.log).length);
  // A max entered since the last session is newer information than the log.
  if (max && canMax(ex) && (!last || (max.source === "entered" && max.date > last.date))) {
    const weight = fromMax(max.w, item.hi, item.left ?? 2);
    return max.source === "related" ? { weight, why: `Rough start from your ${max.from} max. Go by feel` } : { weight, why: `From your ${Math.round(max.w)} lb max` };
  }
  if (!last) return { why: ex.unit === "reps" && item.left !== undefined ? `First time: pick a weight that leaves ${item.left} good reps at ${item.hi}.` : "" };
  const sets = good(last.item.log);
  const top = Math.max(...sets.map((s) => s.w!));
  if (ex.unit !== "reps") return { weight: top, why: "Same as last time" };
  if (deload) {
    const first = [...past].reverse().find((p) => p.block === block && good(p.item.log).length) ?? last;
    return { weight: Math.max(...good(first.item.log).map((s) => s.w!)), why: "Easy week: first-week weight, half the sets" };
  }
  if (last.item.lo !== item.lo || last.item.hi !== item.hi) {
    const best = Math.max(...sets.map((s) => e1rm(s.w!, Math.min(s.r!, 15), last.item.left ?? 2)));
    return { weight: r5(best / (1 + (item.hi + (item.left ?? 2)) / 30)), why: "New rep range, worked out from your last sets" };
  }
  const topSets = sets.filter((s) => s.w === top);
  if (sets.length >= last.item.sets && topSets.length === sets.length && sets.every((s) => s.r! >= item.hi)) return { weight: top + step(ex), why: `Every set hit ${item.hi} last time, so go up` };
  if (sets.every((s) => s.r! < item.lo)) return { weight: r5(top * 0.95), why: `Under ${item.lo} reps last time, so ease back` };
  return { weight: top, why: `Hold until every set hits ${item.hi}` };
}
export const showSets = (l?: SetLog[]) => {
  const s = (l ?? []).filter((x) => x.done && x.r);
  if (!s.length) return "";
  const w = s[0].w;
  return s.every((x) => x.w === w) ? `${w ? `${w} lb x ` : ""}${s.map((x) => x.r).join(", ")}` : s.map((x) => `${x.w ?? 0} x ${x.r}`).join(", ");
};
