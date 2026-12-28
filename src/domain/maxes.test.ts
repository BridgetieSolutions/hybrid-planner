import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { EXERCISES, findExercise } from "./exercises";
import { RELATED, canMax, e1rm, fromMax, isEach, suggestLoad } from "./loads";
import type { LiftItem, Profile } from "./types";
import * as P from "../state/planner";

const T0 = "2026-12-28", bench = findExercise("barbell-bench-press");
const item = (x: Partial<LiftItem> = {}): LiftItem => ({ id: "a", ex: bench.id, block: "main", sets: 3, lo: 6, hi: 10, left: 3, rest: 150, ...x });
const st0 = P.setMax(P.initialState(), bench.id, { w: 225, date: T0 });

describe("one-rep maxes", () => {
  it("turns a max into a working weight that's never above the target, for every rep range", () => {
    expect(fromMax(225, 10, 3)).toBe(155); expect(fromMax(225, 5, 1)).toBe(185); expect(fromMax(225, 3, 1)).toBe(195);
    for (let r = 1; r <= 20; r++) for (let l = 0; l <= 4; l++) for (const m of [95, 225, 405]) { const w = fromMax(m, r, l); expect(w).toBeLessThan(m); expect(e1rm(w, r, l)).toBeLessThanOrEqual(m + 0.01); }
  });
  it("gives a first-time weight, then the log takes over, unless a newer max is entered", () => {
    const max = P.currentMax(st0, bench.id, "2027-01-01")!;
    expect(suggestLoad(item(), bench, [], 0, false, max)).toEqual({ weight: 155, why: "From your 225 lb max" });
    const past = [{ date: "2026-12-30", block: 0, item: item({ log: [10, 10, 10].map((r) => ({ w: 165, r, done: true })) }) }];
    expect(suggestLoad(item(), bench, past, 0, false, max).weight).toBe(170);
    expect(suggestLoad(item(), bench, past, 0, false, { ...max, w: 275, date: "2027-01-01" }).weight).toBe(190);
    expect(suggestLoad(item(), bench, [], 0).weight).toBeUndefined();
  });
  it("updates from better logged sets, and a correction sticks", () => {
    const me: Profile = { goal: "strength", sex: "male", age: 40, heightIn: 70, weightLb: 180, experience: "regular", longestRun: 3, easyPace: "9:30", days: [0, 1, 2, 3, 4], longDay: 4, lifts: 4, runs: 1, time: "AM", doubles: true, minutes: 60, mobility: false, equipment: "gym", limits: [] };
    let st = P.setMax(P.startProgram(P.initialState(), me, T0, T0), bench.id, { w: 200, date: T0 });
    const s = P.weekSessions(st, addDays(T0, 7)).find((x) => x.items?.some((i) => i.ex === bench.id))!;
    st = P.setItems(st, s, (all) => all.map((i) => (i.ex === bench.id ? { ...i, log: [{ w: 185, r: 8, done: true }] } : i)));
    const m = P.currentMax(st, bench.id, "2027-02-01")!;
    expect(m.source).toBe("logged"); expect(m.w).toBeGreaterThan(230);
    expect(P.currentMax(P.setMax(st, bench.id, { w: 190, date: "2027-01-20" }), bench.id, "2027-02-01")).toMatchObject({ w: 190, source: "entered" });
    expect(P.currentMax(P.setMax(P.initialState(), bench.id, null), bench.id, T0)).toBeUndefined();
  });
  it("estimates related lifts below the big one, labels them, and prefers the real number", () => {
    const inc = P.currentMax(st0, "incline-barbell-press", "2027-01-01")!;
    expect(inc).toMatchObject({ source: "related", from: "Barbell Bench Press" }); expect(inc.w).toBeCloseTo(162, 0);
    expect(suggestLoad(item({ ex: "incline-barbell-press" }), findExercise("incline-barbell-press"), [], 0, false, inc).why).toMatch(/Rough start/);
    expect(P.currentMax(P.setMax(st0, "incline-barbell-press", { w: 185, date: T0 }), "incline-barbell-press", "2027-01-01")?.source).toBe("entered");
    expect(P.currentMax(st0, "leg-press", "2027-01-01")).toBeUndefined();
  });
  it("related table points at real lifts and never recommends a wild jump", () => {
    for (const [id, refs] of Object.entries(RELATED)) for (const [ref, share] of refs) { expect(findExercise(id).name).not.toBe("Removed exercise"); expect(canMax(findExercise(id)) && canMax(findExercise(ref))).toBe(true); expect(share).toBeLessThanOrEqual(1.15); if (isEach(findExercise(id))) expect(share).toBeLessThan(0.45); }
  });
  it("skips lifts where a max makes no sense", () => {
    for (const id of ["weighted-pull-up", "push-up", "plank", "box-jump", "farmer-s-carry", "rower", "dead-bug"]) expect(canMax(findExercise(id)), id).toBe(false);
    expect(EXERCISES.filter(canMax).length).toBeGreaterThan(50);
    expect([isEach(findExercise("dumbbell-bench-press")), isEach(findExercise("goblet-squat")), isEach(bench)]).toEqual([true, false, false]);
  });
});
