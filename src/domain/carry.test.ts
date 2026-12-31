import { describe, expect, it } from "vitest";
import type { Profile, Session } from "./types";
import * as P from "../state/planner";

const W = "2026-12-28", T = "2026-12-29";
const me: Profile = { goal: "hybrid", sex: "male", age: 38, heightIn: 70, weightLb: 180, experience: "regular", longestRun: 6, easyPace: "9:30", days: [0, 1, 2, 3, 4, 6], longDay: 6, lifts: 3, runs: 4, time: "AM", doubles: true, minutes: 60, mobility: false, equipment: "gym", limits: [] };
const base = P.startProgram(P.initialState(), me, W, W);
const lift = P.weekSessions(base, W).find((s) => s.items?.length && s.type !== "mobility")!;
const work = (s: Session) => s.items!.filter((i) => i.block !== "prep");
const [a, b, ...others] = work(lift);
/** First lift finished, second has one set done, the rest untouched. */
const st = P.setItems(base, lift, (all) => all.map((i) => (i.id === a.id ? { ...i, log: Array.from({ length: i.sets }, () => ({ w: 100, r: 5, done: true })) } : i.id === b.id ? { ...i, log: [{ w: 90, r: 8, done: true }, {}] } : i)));
const src = P.sessionsOn(st, lift.date).find((x) => x.id === lift.id)!;
const free = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"].find((d) => d !== lift.date && P.sessionsOn(st, d).length < 2)!;
const total = (s: typeof st) => P.weekSessions(s, W).flatMap((x) => x.items ?? []).reduce((n, i) => n + i.sets, 0);

describe("finishing a workout another day", () => {
  it("knows what's left, ignoring warm-ups", () => {
    expect(P.unfinished(src).map((i) => i.id)).toEqual([b, ...others].map((i) => i.id));
    expect(P.partlyDone(src)).toBe(true); expect(P.partlyDone(lift)).toBe(false);
  });
  it("copies only the sets left and never touches the original workout", () => {
    const next = P.carryOver(st, src, P.unfinished(src).map((i) => i.id), free);
    const made = P.sessionsOn(next, free).find((x) => x.title?.endsWith(", the rest"))!;
    expect(made.items!.map((i) => [i.ex, i.sets])).toEqual([[b.ex, b.sets - 1], ...others.map((i) => [i.ex, i.sets])]);
    expect(made.items!.every((i) => !i.log && i.from?.date === lift.date)).toBe(true);
    expect(P.sessionsOn(next, lift.date).find((x) => x.id === lift.id)).toEqual(src);
    expect(P.stillOpen(next, src)).toEqual([]); // not offered twice
    expect(P.stillOpen(P.deleteSession(next, made), src)).toHaveLength(others.length + 1); // offered again if the copy is deleted
  });
  it("never edits a started or past workout, whatever is asked for", () => {
    for (const ids of [src.items!.map((i) => i.id), [b.id], work(src).map((i) => i.id)]) for (const mv of [true, false]) expect(P.sessionsOn(P.carryOver(st, src, ids, free, undefined, mv), lift.date).find((x) => x.id === lift.id)).toEqual(src);
  });
  it("can join a lift already there without losing any of it", () => {
    const other = P.weekSessions(st, W).find((x) => x.items?.length && x.id !== lift.id && x.date !== lift.date && x.type !== "mobility")!;
    const got = P.sessionsOn(P.carryOver(st, src, [others[0].id], other.date, other.id), other.date);
    expect(got.length).toBe(P.sessionsOn(st, other.date).length);
    const items = got.find((x) => x.id === other.id)!.items!;
    expect(items.slice(0, -1)).toEqual(other.items); expect(items.at(-1)!.ex).toBe(others[0].ex); expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
  it("puts a cut-down shared workout back from its link, keeping logged sets", () => {
    const w = { type: "full" as const, title: "Full Body A", date: T, time: "AM" as const, custom: [], items: [["back-squat", 3], ["barbell-bench-press", 3], ["chest-supported-row", 3], ["plank", 3]].map(([ex, sets]) => ({ ex: ex as string, sets: sets as number, block: ex === "plank" ? "core" as const : "main" as const, lo: 6, hi: 10, rest: 120 })) };
    const cut: Session = { id: "x", date: T, type: "full", time: "PM", title: "Full Body A", shared: true, log: { done: true }, items: [{ ...w.items[0], id: "s0", sets: 3, log: [{ w: 185, r: 8, done: true }, { done: true }, { done: true }] }, { ...w.items[1], id: "s1", sets: 1, log: [{ w: 135, r: 8, done: true }] }] };
    const have = { ...P.initialState(), weeks: { [W]: { ...P.addSession(P.initialState(), T, "easy").weeks[W], sessions: [cut] } } };
    const full = P.refillShared(have, w)!;
    expect(full.items!.map((i) => [i.ex, i.sets])).toEqual(w.items.map((i) => [i.ex, i.sets]));
    expect(full.items![0]).toEqual(cut.items![0]); expect(full.items![1].log).toEqual(cut.items![1].log); expect(full.log).toEqual({ done: true });
    expect(P.unfinished(full).map((i) => [i.ex, P.setsLeft(i)])).toEqual([["barbell-bench-press", 2], ["chest-supported-row", 3], ["plank", 3]]);
    const fixed = P.updateSession(have, full);
    expect(P.refillShared(fixed, w)).toBeNull();
    expect(P.pickUp(fixed, "2026-12-30", "2026-12-30")).toMatchObject({ unfinished: true, s: { id: "x" } });
  });
  it("repairs the workout cut down on Dec 29 by itself, once, and touches nothing else", () => {
    const done = (n: number) => Array.from({ length: n }, () => ({ w: 135, r: 8, done: true }));
    const it3 = [["back-squat", "main"], ["barbell-bench-press", "secondary"], ["chest-supported-row", "secondary"]].map(([ex, block], k) => ({ id: `s${k}`, ex, block: block as "main", sets: 3, lo: 6, hi: 10, rest: 120, left: 3, log: done(3) }));
    const cut: Session = { id: "x", date: T, type: "full", time: "PM", title: "Full Body A", shared: true, items: it3 };
    const mk = (x: Session, more: Session[] = []) => ({ ...P.initialState(), weeks: { [W]: { ...P.addSession(P.initialState(), T, "easy").weeks[W], sessions: [x, ...more] } } });
    const fixed = P.repairCut(mk(cut), "2026-12-30"), x = P.sessionsOn(fixed, T)[0];
    expect(x.items!.slice(0, 3)).toEqual(it3);
    expect(x.items!.slice(3).map((i) => [i.ex, i.sets, i.lo, i.hi])).toEqual([["staggered-stance-romanian-deadlift", 2, 10, 20], ["cable-lateral-raise", 2, 10, 20], ["plank", 3, 30, 45]]);
    expect(P.repairCut(fixed, "2026-12-30")).toBe(fixed);
    const u = P.pickUp(fixed, "2026-12-30", "2026-12-30")!;
    expect(u.unfinished).toBe(true); expect(P.stillOpen(fixed, u.s).map((i) => i.ex)).toEqual(["staggered-stance-romanian-deadlift", "cable-lateral-raise", "plank"]);
    for (const other of [{ ...cut, title: "Full Body B" }, { ...cut, shared: undefined }, { ...cut, date: "2026-12-30" }, { ...cut, items: it3.map((i) => ({ ...i, log: undefined })) }, { ...cut, items: [...it3, { ...it3[0], id: "z", ex: "leg-press" }] }]) { const s = mk(other as Session); expect(P.repairCut(s, "2026-12-30")).toBe(s); }
    const late = mk(cut); expect(P.repairCut(late, "2027-01-04")).toBe(late);
    const kept: Session = { id: "r", date: "2026-12-30", type: "full", time: "AM", title: "Full Body A, the rest", items: [{ ...it3[0], id: "q", ex: "plank", block: "core" as "main", log: undefined }] };
    const both = P.repairCut(mk(cut, [kept]), "2026-12-30");
    expect(P.stillOpen(both, P.sessionsOn(both, T)[0]).map((i) => i.ex)).toEqual(["staggered-stance-romanian-deadlift", "cable-lateral-raise"]);
  });
  it("puts a cut-down plan lift back", () => {
    const cut = { ...src, items: [src.items!.find((i) => i.id === a.id)!] }, st2 = P.updateSession(st, cut);
    expect(P.refillPlan(st2, cut)!.items!.map((i) => [i.ex, i.sets])).toEqual(lift.items!.map((i) => [i.ex, i.sets]));
    expect(P.refillPlan(st, src)).toBeNull(); expect(P.refillPlan(st, lift)).toBeNull();
  });
  it("does nothing on the same day, with nothing picked, or on a full day", () => {
    expect(P.carryOver(st, src, [], free)).toBe(st); expect(P.carryOver(st, src, [a.id], src.date)).toBe(st);
    let full = st; while (P.sessionsOn(full, free).length < 2) full = P.addSession(full, free, "easy");
    expect(P.carryOver(full, src, [b.id], free)).toBe(full);
  });
  it("offers this week's lifts by name, before or after the day, even in week one", () => {
    const names = P.weekSessions(base, W).filter((x) => x.items?.length && x.type !== "mobility");
    const got = P.liftChoices(base, T, T);
    expect(got.map((c) => c.s.title).sort()).toEqual(names.filter((x) => x.date !== T).map((x) => x.title).sort());
    expect(got.every((c) => c.from === "week")).toBe(true);
  });
  it("offers the last unfinished lift or run first", () => {
    const next = (d: string, n = 1) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
    const day = next(lift.date);
    let one = P.sessionsOn(st, lift.date).filter((x) => x.id !== lift.id).reduce(P.deleteSession, st);
    for (const x of P.sessionsOn(one, day)) one = P.deleteSession(one, x);
    expect(P.pickUp(one, day, day)).toMatchObject({ kind: "lift", unfinished: true, s: { id: lift.id } });
    const done = P.updateSession(one, { ...P.sessionsOn(one, lift.date)[0], items: [{ ...a, log: Array.from({ length: a.sets }, () => ({ done: true })) }], log: { done: true } });
    if (lift.date === W) expect(P.pickUp(done, day, day)).toMatchObject({ unfinished: false, s: { id: lift.id } });
    const ran = P.addSession(one, lift.date, "easy"), run = P.sessionsOn(ran, lift.date).find((x) => x.type === "easy")!;
    const half = P.updateSession(ran, { ...run, time: "PM", miles: 5, log: { miles: 3, done: true } }), r = P.sessionsOn(half, lift.date).find((x) => x.id === run.id)!;
    expect(P.milesLeft(r)).toBe(2);
    const out = P.carryRun(half, r, day);
    expect(P.sessionsOn(out, day)).toMatchObject([{ type: "easy", miles: 2 }]); expect(P.sessionsOn(out, day)[0].log).toBeUndefined();
    expect(P.sessionsOn(out, lift.date).find((x) => x.id === run.id)).toMatchObject({ miles: 5, log: { miles: 3 } });
    expect(P.pickUp(out, next(day), next(day))?.s.id).not.toBe(run.id);
    const missed = P.carryRun(ran, run, day);
    expect(P.sessionsOn(missed, lift.date).some((x) => x.id === run.id)).toBe(false); expect(P.sessionsOn(missed, day)).toHaveLength(1);
  });
  it("offers the same named workouts to everyone, whatever plan they're on", () => {
    const all = ["Full Body A", "Full Body B", "Full Body C", "Full Body + Carries", "Lower A", "Lower B", "Upper A", "Upper B"].sort();
    for (const lifts of [2, 3, 4]) {
      const s = P.startProgram(P.initialState(), { ...me, lifts, runs: 2 }, W, W);
      const lib = P.libraryChoices(s, T, T), mine = P.liftChoices(s, T, T), there = P.sessionsOn(s, T);
      expect([...lib, ...mine].map((c) => c.s.title).concat(there.filter((x) => x.items && x.type !== "mobility").map((x) => x.title)).filter((v, i, a) => a.indexOf(v) === i).sort()).toEqual(all);
      expect(lib.every((c) => c.s.items!.length > 3)).toBe(true);
      const c = lib[0], day = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"].find((d) => !P.sessionsOn(s, d).length)!;
      const next = P.carryOver(s, c.s, c.s.items!.map((i) => i.id), day), got = P.sessionsOn(next, day);
      expect(got).toHaveLength(1); expect(got[0].title).toBe(c.s.title); expect(got[0].items!.every((i) => !i.from)).toBe(true);
      for (const x of P.weekSessions(s, W)) expect(P.weekSessions(next, W)).toContainEqual(x); // nothing already saved changes
    }
  });
  it("ignores the sample schedule from before the plan started", () => {
    expect(P.pickUp(base, W, W)).toBeNull();
    expect(P.liftChoices(base, W, W).some((c) => c.from === "earlier")).toBe(false);
  });
  it("never offers the future, the same day, or a run with nowhere to go", () => {
    expect(P.pickUp(base, "2027-01-03", W)?.s.date ?? W).toBe(W);
    for (const d of ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"]) { const u = P.pickUp(base, d, "2027-01-01"); if (u) { expect(u.s.date < d).toBe(true); if (P.sessionsOn(base, d).length >= 2) expect(u.kind).toBe("lift"); } }
  });
  it("brings back a plan lift that was replaced or deleted", () => {
    const gone = P.deleteSession(base, lift);
    const c = P.liftChoices(gone, free, T).find((x) => x.s.title === lift.title)!;
    expect(c.from).toBe("plan");
    const next = P.carryOver(gone, c.s, c.s.items!.map((i) => i.id), lift.date);
    expect(P.sessionsOn(next, lift.date).some((x) => x.title === lift.title)).toBe(true);
  });
  it("lists each older lift once and moves an untouched one whole", () => {
    const later = P.liftChoices(base, "2027-01-13", "2027-01-13"), titles = later.map((c) => c.s.title);
    expect(new Set(titles).size).toBe(titles.length);
    const next = P.carryOver(base, lift, lift.items!.map((i) => i.id), free, undefined, true);
    expect(P.sessionsOn(next, lift.date).some((x) => x.id === lift.id)).toBe(false);
    expect(P.sessionsOn(next, free).find((x) => x.title === lift.title)).toMatchObject({ slot: lift.slot, block: lift.block });
    expect(total(next)).toBe(total(base));
  });
});
