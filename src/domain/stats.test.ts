import { describe, expect, it } from "vitest";
import { addDays, weekOf } from "./dates";
import { isRun } from "./engine";
import { computeStats, drift, paceMin, pct, showPace } from "./stats";
import type { AppState, Profile } from "./types";
import * as P from "../state/planner";

const T0 = "2026-12-28";
const profile: Profile = { goal: "hybrid", sex: "male", age: 40, heightIn: 70, weightLb: 180, bodyFat: 18, experience: "regular", longestRun: 6, easyPace: "9:30", days: [0, 1, 2, 3, 4, 5, 6], longDay: 6, lifts: 3, runs: 4, time: "AM", doubles: true, minutes: 60, mobility: false, equipment: "gym", limits: [] };

/** Four weeks: everything done, pace and heart rate improving, quick carb eaten on even weeks only. */
export function lived(weeks = 4): AppState {
  let st = P.startProgram(P.initialState(), profile, T0, T0);
  for (const f of ["banana", "white-rice", "eggs", "spinach", "avocado", "lmnt"]) st = P.patchFood(st, f, { fav: true });
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(T0, i), w = Math.floor(i / 7);
    st = P.fillFavorites(st, [d]);
    for (const slot of P.planFor(st, d).windows.flatMap((x) => x.slots))
      if (!(slot.key === "preRun:quick" && w % 2)) st = P.setSlot(st, d, slot.key, P.picksOn(st, d)[slot.key].map((p) => ({ ...p, eaten: true })));
    for (const s of P.sessionsOn(st, d)) {
      const items = s.items?.map((it) => ({ ...it, log: Array.from({ length: it.sets }, () => ({ w: 100 + 5 * w, r: 8, done: true })) }));
      st = P.updateSession(st, { ...s, ...(items ? { items } : {}), log: { done: true, ...(isRun(s) ? { miles: s.miles, pace: w % 2 ? "9:40" : "9:20", hr: 150 - 4 * w } : {}) } });
    }
  }
  return st;
}

describe("stats", () => {
  it("parses and prints pace", () => { expect(paceMin("9:05")).toBeCloseTo(9.083, 2); expect(paceMin("fast")).toBeUndefined(); expect(paceMin("9:75")).toBeUndefined(); expect(showPace(9.999)).toBe("10:00"); });
  it("empty app has nothing to say and never divides by zero", () => {
    const s = computeStats(P.initialState(), T0, 4);
    expect(s.hasAny).toBe(false); expect(s.insights).toEqual([]); expect(pct(s.sessions)).toBe(0);
  });
  const app = lived(), end = addDays(T0, 27);
  const s = computeStats(app, end, 4);
  it("counts sessions and miles exactly", () => {
    const all = [0, 1, 2, 3].flatMap((w) => P.weekSessions(app, addDays(T0, 7 * w)));
    expect(s.sessions).toEqual({ hit: all.length, of: all.length });
    expect(s.runs.of + s.lifts.of).toBe(all.length);
    expect(s.milesTotal).toBeCloseTo(all.filter(isRun).reduce((n, x) => n + x.miles!, 0), 1);
    expect(s.weeks.map((w) => w.done)).toEqual(s.weeks.map((w) => w.planned));
  });
  it("sees the engine improving and fueled runs being faster, with the counts shown", () => {
    expect(drift(s.beats)!).toBeLessThan(-2);
    expect(Math.round((s.fueledPace!.not - s.fueledPace!.fueled) * 60)).toBe(20);
    expect(s.insights.map((i) => i.text).join(" ")).toMatch(/fewer heartbeats.*20 sec a mile faster/);
  });
  it("tracks fuel moments: every dinner, half the pre-run carbs", () => {
    expect(pct(s.moments.find((m) => m.id === "prior")!.rate)).toBe(100);
    expect(s.moments.find((m) => m.id === "pre")!.rate).toEqual({ hit: 8, of: 15 }); // the 16th is today, still open
    expect(s.topFoods[0].count).toBeGreaterThan(10);
  });
  it("lift trend rises and leaves out added-weight pull-ups", () => {
    expect(s.lifts1rm.some((l) => l.points.length === 4 && l.change > 0)).toBe(true);
    expect(s.lifts1rm.some((l) => l.id.startsWith("weighted-"))).toBe(false);
  });
  it("days before the first entry and the rest of today are not misses", () => {
    let one = P.startProgram(P.initialState(), { ...profile }, T0, addDays(T0, 2));
    one = { ...one, core: { ...one.core, body: [] } };
    const d = addDays(T0, 2), x = P.sessionsOn(one, d)[0];
    one = P.updateSession(one, { ...x, log: { done: true } });
    const r = computeStats(one, d, 4);
    expect(r.from).toBe(d); expect(r.sessions).toEqual({ hit: 1, of: 1 }); expect(r.fuel.of).toBe(0);
  });
  it("flags a mileage jump, and only a real one", () => {
    const run = P.sessionsOn(app, end).find(isRun)!;
    const spike = P.updateSession(app, { ...run, log: { ...run.log, miles: 30 } });
    expect(computeStats(spike, end, 4).insights[0].text).toMatch(/big jump/);
    expect(s.insights.some((i) => /big jump/.test(i.text))).toBe(false);
  });
  it("stays quiet about pace without enough runs on both sides", () => expect(computeStats(app, addDays(T0, 8), 4).fueledPace).toBeUndefined());
  it("moves the window", () => expect(computeStats(lived(6), addDays(T0, 41), 4).from).toBe(addDays(weekOf(addDays(T0, 41)), -21)));
});
