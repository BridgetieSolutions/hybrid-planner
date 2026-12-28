/** What to put on the bar, from what you actually did. */
import type { Exercise, LiftItem, SetLog } from "./types";

export interface PastLift { date: string; block?: number; item: LiftItem }
const good = (l?: SetLog[]) => (l ?? []).filter((s) => s.done && s.r && s.w !== undefined && s.w > 0);
const step = (ex: Exercise) => (ex.equipment === "gym" && ["squat", "hinge"].includes(ex.pattern) ? 10 : 5);
const r5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Estimated one-rep max (Epley), counting reps left in the tank. */
export const e1rm = (w: number, reps: number, left = 0) => w * (1 + (reps + left) / 30);

/** `past` is newest first, same exercise, before this session. */
export function suggestLoad(item: LiftItem, ex: Exercise, past: PastLift[], block?: number, deload = false): { weight?: number; why: string } {
  const last = past.find((p) => good(p.item.log).length);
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
