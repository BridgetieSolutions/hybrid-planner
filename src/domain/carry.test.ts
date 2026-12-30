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
  it("moves only the sets left and never counts them twice", () => {
    const next = P.carryOver(st, src, P.unfinished(src).map((i) => i.id), free, true);
    const made = P.sessionsOn(next, free).find((x) => x.title?.endsWith(", the rest"))!;
    expect(made.items!.map((i) => [i.ex, i.sets])).toEqual([[b.ex, b.sets - 1], ...others.map((i) => [i.ex, i.sets])]);
    expect(made.items!.every((i) => !i.log)).toBe(true);
    const old = P.sessionsOn(next, lift.date).find((x) => x.id === lift.id)!;
    expect(work(old).map((i) => [i.ex, i.sets, i.log?.length])).toEqual([[a.ex, a.sets, a.sets], [b.ex, 1, 1]]);
    expect(total(next)).toBe(total(st));
  });
  it("can leave the original alone, repeat it whole, or join a lift already there", () => {
    const again = P.carryOver(st, src, src.items!.map((i) => i.id), free, false);
    expect(P.sessionsOn(again, lift.date).find((x) => x.id === lift.id)).toEqual(src);
    const other = P.weekSessions(st, W).find((x) => x.items?.length && x.id !== lift.id && x.date !== lift.date && x.type !== "mobility")!;
    const joined = P.carryOver(st, src, [others[0].id], other.date, true, other.id);
    const got = P.sessionsOn(joined, other.date);
    expect(got.length).toBe(P.sessionsOn(st, other.date).length);
    const items = got.find((x) => x.id === other.id)!.items!;
    expect(items.at(-1)!.ex).toBe(others[0].ex); expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
  it("does nothing on the same day, with nothing picked, or on a full day", () => {
    expect(P.carryOver(st, src, [], free, true)).toBe(st); expect(P.carryOver(st, src, [a.id], src.date, true)).toBe(st);
    let full = st; while (P.sessionsOn(full, free).length < 2) full = P.addSession(full, free, "easy");
    expect(P.carryOver(full, src, [b.id], free, true)).toBe(full);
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
    expect(P.sessionsOn(out, lift.date).find((x) => x.id === run.id)).toMatchObject({ miles: 3, log: { miles: 3 } });
    const missed = P.carryRun(ran, run, day);
    expect(P.sessionsOn(missed, lift.date).some((x) => x.id === run.id)).toBe(false); expect(P.sessionsOn(missed, day)).toHaveLength(1);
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
    const next = P.carryOver(gone, c.s, c.s.items!.map((i) => i.id), lift.date, false);
    expect(P.sessionsOn(next, lift.date).some((x) => x.title === lift.title)).toBe(true);
  });
  it("lists each older lift once and moves an untouched one whole", () => {
    const later = P.liftChoices(base, "2027-01-13", "2027-01-13"), titles = later.map((c) => c.s.title);
    expect(new Set(titles).size).toBe(titles.length);
    const next = P.carryOver(base, lift, lift.items!.map((i) => i.id), free, true);
    expect(P.sessionsOn(next, lift.date).some((x) => x.id === lift.id)).toBe(false);
    expect(P.sessionsOn(next, free).find((x) => x.title === lift.title)).toMatchObject({ slot: lift.slot, block: lift.block });
    expect(total(next)).toBe(total(base));
  });
});
