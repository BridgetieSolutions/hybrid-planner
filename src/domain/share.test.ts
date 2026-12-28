import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { customExercise, findExercise } from "./exercises";
import { isRun } from "./engine";
import { SHARE_BASE, readShare, shareLink } from "./share";
import type { Profile } from "./types";
import * as P from "../state/planner";

const T0 = "2026-12-28";
const me: Profile = { goal: "hybrid", sex: "male", age: 40, heightIn: 70, weightLb: 180, experience: "regular", longestRun: 6, easyPace: "9:30", days: [0, 1, 2, 3, 4, 5, 6], longDay: 6, lifts: 3, runs: 4, time: "AM", doubles: true, minutes: 60, mobility: true, equipment: "gym", limits: [] };
const mine = P.startProgram(P.initialState(), me, T0, T0);
const theirs = P.startProgram(P.initialState(), { ...me, goal: "strength", lifts: 4, runs: 2, age: 25 }, T0, T0);
const lift = P.weekSessions(mine, T0).find((s) => s.type === "lower")!;
const run = P.weekSessions(mine, T0).find((s) => s.type === "medium")!;
const pack = (o: unknown) => `${SHARE_BASE}#w=${btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;

describe("sharing a workout", () => {
  it("round-trips a lift inside a message, without weights or logs", () => {
    const logged = { ...lift, items: lift.items!.map((i) => ({ ...i, log: [{ w: 987, r: 5, done: true }] })) };
    const url = shareLink(logged), w = readShare(`Train with me! ${url} see you there`)!;
    expect(w).toMatchObject({ type: "lower", title: lift.title, date: lift.date, time: lift.time });
    expect(w.items).toEqual(lift.items!.map(({ id: _i, log: _l, ...i }) => i));
    expect(atob(url.split("#w=")[1].replace(/-/g, "+").replace(/_/g, "/"))).not.toContain("987");
    expect(url.length).toBeLessThan(2000);
  });
  it("carries the sender's own exercises and odd characters", () => {
    const ex = customExercise("c-zercher-1", "Zërcher “Hold” 💪", "squat");
    const w = readShare(shareLink({ ...lift, title: "Legs & <b>lungs</b>", items: [{ ...lift.items![3], ex: ex.id }] }, [ex]))!;
    expect(w.title).toBe("Legs & <b>lungs</b>"); expect(findExercise(w.items[0].ex, w.custom).name).toBe("Zërcher “Hold” 💪");
    const st = P.acceptShared(theirs, w, T0, P.suggestReplace(theirs, T0, w.type));
    expect(st.core.exercises.map((e) => e.id)).toEqual([ex.id]);
  });
  it("rejects junk and tames hostile values", () => {
    for (const bad of ["", "hello", `${SHARE_BASE}#w=%%%`, `${SHARE_BASE}#w=AAAAAAAAAAAAAAAA`, pack({ v: 2, t: "lower", d: T0 }), pack({ v: 1, t: "constructor", d: T0 }), pack({ v: 1, t: "lower", d: "2026-99-99" }), pack(null), pack([1, 2, 3, 4, 5, 6])]) expect(readShare(bad), bad).toBeNull();
    const w = readShare(pack({ v: 1, t: "upper", d: T0, n: "x".repeat(500), i: [["barbell-bench-press", 2, 1e9, -5, 0, 99, "a"], ["nope", 2, 3, 5, 5, 1, 60], ["plank", 99, 3, 5, 5, 1, 60], "junk"], x: [["__proto__", "a", "squat"], ["c-ok", "Ok", "bad"]] }))!;
    expect(w.title).toHaveLength(60); expect(w.items).toEqual([{ ex: "barbell-bench-press", block: "main", sets: 12, lo: 1, hi: 1, left: 5, rest: 90 }]); expect(w.custom).toEqual([]);
  });
  it("replaces the same kind of workout, keeps the other one, and leaves the rest of the week alone", () => {
    const w = readShare(shareLink(lift))!;
    const day = P.weekSessions(theirs, T0).find((s) => ["upper", "lower"].includes(s.type))!.date;
    const id = P.suggestReplace(theirs, day, w.type)!, before = P.sessionsOn(theirs, day);
    const n = P.acceptShared(theirs, w, day, id), after = P.sessionsOn(n, day);
    expect(after).toHaveLength(before.length); expect(after.some((s) => s.id === id)).toBe(false);
    expect(after.find((s) => s.shared)).toMatchObject({ title: lift.title, type: "lower" });
    expect(new Set(after.map((s) => s.time)).size).toBe(after.length);
    const others = (st: typeof n) => P.weekSessions(st, T0).filter((s) => s.date !== day).map((s) => s.id);
    expect(others(n)).toEqual(others(theirs)); expect(P.weekSessions(n, addDays(T0, 7))).toEqual(P.weekSessions(theirs, addDays(T0, 7)));
  });
  it("never replaces a logged workout or makes a third", () => {
    const w = readShare(shareLink(lift))!;
    let st = P.initialState(); const two = addDays(T0, 1);
    const [a, b] = P.sessionsOn(st, two);
    expect(P.acceptShared(st, w, two, null)).toBe(st);
    st = P.updateSession(st, { ...a, log: { done: true } });
    expect(P.acceptShared(st, w, two, a.id)).toBe(st); expect(P.suggestReplace(st, two, "speed")).toBe(b.id);
    st = P.updateSession(st, { ...b, log: { done: true } }); expect(P.suggestReplace(st, two, "lower")).toBeNull();
  });
  it("meals follow, and a shared run uses the taker's heart rate", () => {
    const w = readShare(shareLink(run))!, rest = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(T0, i)).find((d) => !P.sessionsOn(theirs, d).some(isRun))!;
    const before = P.sessionsOn(theirs, rest).length, n = P.acceptShared(theirs, w, rest, before >= 2 ? P.suggestReplace(theirs, rest, w.type) : null);
    expect(P.planFor(n, rest).windows.some((x) => x.id === "preRun")).toBe(true);
    expect(P.sessionsOn(n, rest).find((s) => s.shared)?.hr).not.toBe(run.hr);
    expect(P.sessionsOn(n, rest).find((s) => s.shared)?.miles).toBe(run.miles);
  });
});
