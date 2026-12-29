import { describe, expect, it } from "vitest";
import { addDays, dow, weekDays, weekOf } from "./dates";
import { mediumHr, navyBodyFat, proteinRange } from "./body";
import { conflictsFor } from "./engine";
import { EXERCISES, findExercise } from "./exercises";
import { e1rm, suggestLoad } from "./loads";
import { buildProgram, fitCounts, locate, programSessions, volume } from "./program";
import { EVENTS, GOALS, VOLUME } from "./programRules";
import type { EventId, GoalId, LiftItem, Muscle, Profile } from "./types";
import * as P from "../state/planner";

const base: Profile = {
  goal: "hybrid", sex: "male", age: 40, heightIn: 70, weightLb: 180, experience: "regular", longestRun: 6, easyPace: "9:30",
  days: [0, 1, 2, 3, 4, 5, 6], longDay: 6, lifts: 3, runs: 4, time: "AM", doubles: true, minutes: 60, mobility: true, equipment: "gym", limits: [],
};
const START = "2026-12-28";
const weeksOf = (g: ReturnType<typeof buildProgram>) => g.runs.map((_, i) => addDays(g.start, i * 7));

describe("body math", () => {
  it("Navy method matches a worked value and rejects bad tape numbers", () => {
    // 86.010*log10(36-15.5) - 70.041*log10(70) + 36.76
    expect(navyBodyFat("male", 70, 15.5, 36)).toBeCloseTo(86.01 * Math.log10(20.5) - 70.041 * Math.log10(70) + 36.76, 1);
    expect(navyBodyFat("male", 70, 40, 36)).toBeNull();
    expect(navyBodyFat("female", 65, 13, 30)).toBeNull();
    expect(navyBodyFat("female", 65, 13, 30, 38)).toBeGreaterThan(20);
  });
  it("protein follows body weight, tempered at higher body fat", () => {
    expect(proteinRange({ weightLb: 180, sex: "male" })).toEqual([115, 165]);
    expect(proteinRange({ weightLb: 280, sex: "male", bodyFat: 38 })[1]).toBeLessThan(proteinRange({ weightLb: 280, sex: "male" })[1]);
  });
  it("aerobic zone lands on 140-150 at 38", () => expect(mediumHr(38)).toBe("140–150"));
});

describe("library", () => {
  it("ids are unique and event lifts exist", () => {
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const ev of Object.values(EVENTS)) for (const [pt, id] of Object.entries(ev.use ?? {})) expect(findExercise(id!).pattern).toBe(pt);
  });
});

describe("every setup combination", () => {
  const goals = Object.keys(GOALS).filter((g) => g !== "event") as GoalId[];
  const cases: Profile[] = [];
  for (const experience of ["new", "returning", "regular", "advanced"] as const)
    for (const equipment of ["gym", "db", "bw"] as const)
      for (const lifts of [1, 2, 3, 4, 5]) for (const minutes of [30, 60, 75]) {
        for (const goal of goals) cases.push({ ...base, goal, experience, equipment, lifts, minutes, runs: lifts === 5 ? 2 : 4 });
        for (const event of Object.keys(EVENTS) as EventId[]) cases.push({ ...base, goal: "event", event, eventDate: "2027-05-02", experience, equipment, lifts, minutes });
      }
  it(`${cases.length} plans: real lifts, under every recovery ceiling, max two a day, no Heavy Lower into a key run`, () => {
    for (const p of cases) {
      const tag = JSON.stringify([p.goal, p.event, p.experience, p.equipment, p.lifts, p.minutes]);
      const g = buildProgram(p, START);
      for (const w of weeksOf(g)) {
        const ss = programSessions(g, p, w)!;
        const v = volume(ss.flatMap((s) => s.items ?? []));
        for (const m of Object.keys(VOLUME) as Muscle[]) expect(v[m], tag + m + w).toBeLessThanOrEqual(VOLUME[m].ceiling);
        for (const s of ss) for (const i of s.items ?? []) {
          const e = findExercise(i.ex);
          expect(e.name, tag).not.toBe("Removed exercise");
          expect(i.sets, tag).toBeGreaterThan(0); expect(i.lo, tag).toBeGreaterThanOrEqual(1); expect(i.hi, tag).toBeGreaterThanOrEqual(i.lo);
          if (equipmentBad(p, e.equipment)) throw new Error(tag + e.name);
        }
        for (const d of weekDays(w)) {
          const day = ss.filter((s) => s.date === d);
          expect(day.length, tag + d).toBeLessThanOrEqual(2);
          expect(new Set(day.map((s) => s.time)).size, tag + d).toBe(day.length);
          expect(conflictsFor(day, ss.filter((s) => s.date === addDays(d, 1))), tag + d).toEqual([]);
        }
      }
    }
  }, 120_000);
  const equipmentBad = (p: Profile, e: string) => (p.equipment === "bw" && e !== "bw") || (p.equipment === "db" && e === "gym");
});

describe("blocks", () => {
  const g = buildProgram({ ...base, goal: "muscle", runs: 0, lifts: 4 }, START);
  const wk = (i: number) => programSessions(g, { ...base, runs: 0 }, addDays(START, i * 7))!;
  const sets = (i: number) => wk(i).flatMap((s) => s.items!).filter((x) => x.left !== undefined).reduce((n, x) => n + x.sets, 0);
  it("sets climb, effort rises, last week backs off", () => {
    expect(sets(0)).toBeLessThan(sets(1)); expect(sets(1)).toBeLessThan(sets(2)); expect(sets(2)).toBeLessThanOrEqual(sets(3));
    expect(sets(4)).toBeLessThan(sets(0));
    const left = [0, 1, 2, 3, 4].map((i) => wk(i).find((s) => s.type === "lower")!.items!.find((x) => x.block === "main")!.left);
    expect(left).toEqual([3, 2, 2, 1, 4]);
  });
  it("lifts stay put within a block and rotate between blocks", () => {
    const names = (i: number) => wk(i).flatMap((s) => (s.type === "mobility" ? [] : s.items!.map((x) => x.ex))).join();
    expect(names(0)).toBe(names(4)); expect(names(0)).not.toBe(names(5));
  });
  it("limits remove stressful lifts", () => {
    const q = buildProgram({ ...base, limits: ["back", "knee", "shoulder", "hip"] }, START);
    for (const i of q.blocks.flatMap((b) => b.days).flatMap((d) => d.items)) expect(findExercise(i.ex).stress).toEqual([]);
  });
  it("without two-a-days, sessions fit the days", () => {
    const p = { ...base, doubles: false, days: [0, 2, 4, 6] };
    const c = fitCounts(p); expect(c.lifts + c.runs).toBe(4);
    const ss = programSessions(buildProgram(p, START), p, START)!;
    expect(new Set(ss.map((s) => s.date)).size).toBe(ss.length);
    for (const s of ss) expect(p.days).toContain(dow(s.date));
  });
});

describe("events", () => {
  const p: Profile = { ...base, goal: "event", event: "marathon", eventDate: "2027-05-02", longestRun: 8 };
  const g = buildProgram(p, START);
  it("ends on race week, builds the long run, tapers", () => {
    const last = addDays(g.start, (g.runs.length - 1) * 7);
    expect(weekOf(p.eventDate!)).toBe(last);
    const long = g.runs.map((r) => r.long);
    expect(Math.max(...long)).toBeGreaterThanOrEqual(16);
    expect(long.at(-1)!).toBeLessThan(Math.max(...long) / 2);
    const race = programSessions(g, p, last)!;
    expect(race.find((s) => s.date === p.eventDate)).toMatchObject({ title: "Marathon", miles: 26.2 });
    expect(race.some((s) => s.date === "2027-05-01")).toBe(false);
  });
  it("never adds more than about 10% or half a mile to the long run", () => {
    let best = g.runs[0].long;
    for (const r of g.runs) { expect(r.long).toBeLessThanOrEqual(Math.max(best * 1.1, best) + 0.5); best = Math.max(best, r.long); }
  });
  it("warns when time is short", () => expect(buildProgram({ ...p, eventDate: "2027-02-07" }, START).notes.join()).toMatch(/short/));
  it("handles an event this week and one a year out", () => {
    for (const d of ["2026-12-30", "2027-12-19"]) { const q = { ...p, eventDate: d }; const h = buildProgram(q, START); expect(locate(h, weekOf(d))?.finished).toBe(false); expect(programSessions(h, q, weekOf(d))!.some((s) => s.title === "Marathon")).toBe(true); }
  });
});

describe("weight suggestions", () => {
  const bench = findExercise("barbell-bench-press");
  const item: LiftItem = { id: "a", ex: bench.id, block: "main", sets: 3, lo: 6, hi: 10, left: 2, rest: 150 };
  const past = (r: number[], w = 185, x: Partial<LiftItem> = {}) => [{ date: "2026-12-28", block: 0, item: { ...item, ...x, log: r.map((n) => ({ w, r: n, done: true })) } }];
  it("goes up only when every set tops the range", () => {
    expect(suggestLoad(item, bench, past([10, 10, 10]), 0).weight).toBe(190);
    expect(suggestLoad(item, bench, past([10, 9, 8]), 0).weight).toBe(185);
    expect(suggestLoad(item, bench, past([5, 5, 4]), 0).weight).toBe(175);
    expect(suggestLoad(item, bench, [], 0).weight).toBeUndefined();
  });
  it("converts between rep ranges", () => {
    const heavy = suggestLoad({ ...item, lo: 3, hi: 5 }, bench, past([10, 10, 10]), 1).weight!;
    expect(heavy).toBeGreaterThan(185); expect(heavy).toBeLessThan(e1rm(185, 10, 2));
  });
});

describe("program in the app", () => {
  const st0 = P.initialState();
  it("replaces unlogged workouts, keeps logged ones, food and earlier weeks", () => {
    let st = P.setSlot(st0, START, "lunch:protein", [{ foodId: "eggs" }]);
    const done = P.sessionsOn(st, START)[0];
    st = P.updateSession(st, { ...done, log: { done: true } });
    const n = P.startProgram(st, base, START, START);
    expect(P.sessionsOn(n, START).find((s) => s.id === done.id)?.log?.done).toBe(true);
    expect(P.sessionsOn(n, START).filter((s) => s.type === "upper" || s.type === "lower" || s.type === "full")).toHaveLength(1);
    expect(P.picksOn(n, START)["lunch:protein"][0].foodId).toBe("eggs");
    expect(P.weekSessions(n, "2027-01-04").some((s) => s.items?.length)).toBe(true);
    expect(P.weekSessions(n, "2026-12-21")).toEqual(P.weekSessions(st0, "2026-12-21"));
    for (const d of weekDays(START)) expect(P.sessionsOn(n, d).length).toBeLessThanOrEqual(2);
  });
  const st = P.startProgram(st0, base, START, START);
  const lift = P.weekSessions(st, START).find((s) => s.type === "upper")!;
  const it0 = lift.items!.find((i) => i.block === "main")!;
  it("swaps for one session or the rest of the block", () => {
    const ex = findExercise("machine-chest-press");
    const next = (s: typeof st, w: string) => P.weekSessions(s, w).find((x) => x.slot === lift.slot)!.items!.find((i) => i.id === it0.id)!.ex;
    const one = P.swapExercise(st, lift, it0.id, ex, false);
    expect(next(one, START)).toBe(ex.id); expect(next(one, "2027-01-04")).toBe(it0.ex);
    const all = P.swapExercise(st, lift, it0.id, ex, true);
    expect(next(all, "2027-01-04")).toBe(ex.id); expect(next(all, "2027-02-01")).not.toBe(ex.id);
  });
  it("'too much' trims next week, 'easy' adds", () => {
    const n = (feel?: "easy" | "hard") => P.weekSessions(feel ? P.updateSession(st, { ...lift, log: { done: true, feel } }) : st, "2027-01-04").find((x) => x.slot === lift.slot)!.items!.reduce((a, i) => a + i.sets, 0);
    expect(n("hard")).toBeLessThan(n()); expect(n("easy")).toBeGreaterThan(n());
  });
  it("keeps moved days for later weeks", () => {
    const free = weekDays(START).find((d) => P.sessionsOn(st, d).length < 2 && d !== lift.date)!;
    const n = P.keepDays(P.moveSession(st, lift, free), START);
    expect(dow(P.weekSessions(n, "2027-01-04").find((x) => x.slot === lift.slot)!.date)).toBe(dow(free));
  });
  it("backup round-trips; old backups still load", () => {
    expect(P.parseBackup(P.exportJson(st))).toEqual(JSON.parse(JSON.stringify(st)));
    const old = JSON.parse(P.exportJson(st0)); for (const k of ["profile", "program", "body", "exercises", "setupDone", "trackAmounts", "usual", "portionSize", "tourDone", "checklistHidden", "maxes", "aisles", "sendTo"]) delete old.state.core[k];
    expect(P.parseBackup(JSON.stringify(old)).core.program).toBeNull();
  });
});
