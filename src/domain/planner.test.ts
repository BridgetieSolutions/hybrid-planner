import { describe, expect, it } from "vitest";
import { DEFAULT_SUPPLEMENTS } from "./defaults";
import { allSlots, computeDayNutrition as plan, conflictsFor } from "./engine";
import { computeDoses } from "./supplements";
import type { DayPlan, Session, SessionType, TimeSlot, WindowId } from "./types";
import * as P from "../state/planner";
import { addDays, weekDays } from "./dates";

const s = (type: SessionType, time: TimeSlot = "AM", extra: Partial<Session> = {}): Session => ({ id: type + time, date: "2026-12-28", type, time, ...extra });
const slot = (p: DayPlan, w: WindowId, macro: string) => p.windows.find((x) => x.id === w)?.slots.find((x) => x.macros.includes(macro as any));
const ids = (p: DayPlan) => p.windows.map((w) => w.id);

describe("day-prior rules", () => {
  it("long run tomorrow: dinner carbs High + electrolytes", () => {
    const p = plan([], [s("long")]);
    expect(slot(p, "dinner", "complex")).toMatchObject({ level: "High", reason: "Long Run tomorrow" });
    expect(slot(p, "dinner", "electrolytes")).toBeTruthy();
  });
  it.each(["speed", "lower"] as const)("%s tomorrow: dinner carbs Moderate-High, no electrolytes", (t) => {
    const p = plan([s("medium")], [s(t)]);
    expect(slot(p, "dinner", "complex")?.level).toBe("Moderate-High");
    expect(slot(p, "dinner", "electrolytes")).toBeUndefined();
  });
  it("highest match wins regardless of order", () => {
    for (const t of [[s("long"), s("lower", "PM")], [s("lower"), s("long", "PM")]])
      expect(slot(plan([], t), "dinner", "complex")?.level).toBe("High");
  });
  it("medium, easy, upper tomorrow leave dinner alone", () => {
    for (const t of ["medium", "easy", "upper", "mobility"] as const)
      expect(slot(plan([], [s(t)]), "dinner", "complex")).toBeUndefined();
  });
});

describe("day-of rules", () => {
  it.each(["long", "speed", "medium"] as const)("%s adds a pre-run quick carb", (t) => {
    const p = plan([s(t)], []);
    expect(p.windows[0]).toMatchObject({ id: "preRun", hint: "60 min prior" });
    expect(slot(p, "preRun", "quick")?.level).toBe("High");
  });
  it("AM session recovers at breakfast, PM session in its own window", () => {
    expect(slot(plan([s("medium")], []), "breakfast", "protein")).toMatchObject({ level: "High", reason: "Recovery" });
    const pm = plan([s("upper", "PM")], []);
    expect(slot(pm, "afternoon", "protein")?.level).toBe("High");
    expect(slot(pm, "afternoon", "complex")?.level).toBe("Moderate");
  });
  it("PM run puts pre-run after lunch", () => {
    expect(ids(plan([s("medium", "PM")], []))).toEqual(["breakfast", "lunch", "preRun", "afternoon", "dinner"]);
  });
  it("double day adds midday refuel with either carb, protein, electrolytes", () => {
    const p = plan([s("speed"), s("lower", "PM")], []);
    expect(p.dayType).toBe("double");
    expect(p.windows.find((w) => w.id === "midday")?.slots.map((x) => x.macros)).toEqual([["quick", "complex"], ["protein"], ["electrolytes"]]);
  });
  it("lift-only: no pre-run, no midday, protein High, lunch carbs before a PM lift", () => {
    const p = plan([s("lower", "PM")], []);
    expect(ids(p)).toEqual(["breakfast", "lunch", "afternoon", "dinner"]);
    expect(slot(p, "lunch", "complex")).toMatchObject({ level: "Moderate", reason: "Before lift" });
  });
  it("rest, easy and mobility: carbs Light-Moderate and morning only", () => {
    for (const d of [[], [s("easy")], [s("mobility")]]) {
      const p = plan(d, []);
      expect(p.dayType).toBe("rest");
      expect(slot(p, "breakfast", "complex")?.level).toBe("Light-Moderate");
      expect(slot(p, "lunch", "complex")).toBeUndefined();
      expect(slot(p, "dinner", "complex")).toBeUndefined();
    }
  });
});

describe("conflicts", () => {
  it("flags Heavy Lower before Long or Speed only", () => {
    expect(conflictsFor([s("lower")], [s("long")])).toHaveLength(1);
    expect(conflictsFor([s("lower")], [s("speed")])).toHaveLength(1);
    expect(conflictsFor([s("lower")], [s("medium")])).toHaveLength(0);
    expect(conflictsFor([s("long")], [s("lower")])).toHaveLength(0);
  });
});

const W = "2026-12-28"; // a Monday
const [mon, tue, wed, , fri, sat, sun] = weekDays(W);

describe("schedule", () => {
  it("default week: 5 runs, 3 lifts, no conflicts, never more than 2 a day", () => {
    const st = P.initialState();
    const all = P.weekSessions(st, W);
    expect(all.filter((x) => x.type === "medium")).toHaveLength(3);
    expect(all.filter((x) => ["lower", "upper", "full"].includes(x.type))).toHaveLength(3);
    for (const d of weekDays(W)) {
      expect(P.sessionsOn(st, d).length).toBeLessThanOrEqual(2);
      expect(conflictsFor(P.sessionsOn(st, d), P.sessionsOn(st, addDays(d, 1)))).toEqual([]);
    }
  });
  it("moving the long run refuels old day, new day and both nights before", () => {
    const st = P.initialState();
    const long = P.sessionsOn(st, sun)[0];
    expect(slot(P.planFor(st, sat), "dinner", "complex")?.level).toBe("High");
    const n = P.moveSession(st, long, sat);
    expect(slot(P.planFor(n, sat), "dinner", "complex")?.level).toBe("Light");
    expect(slot(P.planFor(n, fri), "dinner", "complex")?.level).toBe("High");
    expect(P.planFor(n, sun).dayType).toBe("rest");
    expect(P.planFor(n, sat).dayType).toBe("run");
    expect(P.affectedDays(sun, sat)).toEqual([fri, sat, sun]);
  });
  it("moves across weeks, refuses a full day, takes the free half of the day", () => {
    const st = P.initialState();
    const long = P.sessionsOn(st, sun)[0];
    const n = P.moveSession(st, long, "2027-01-04");
    expect(P.sessionsOn(n, sun)).toHaveLength(0);
    expect(P.sessionsOn(n, "2027-01-04").map((x) => x.type)).toEqual(["long", "upper"]);
    expect(P.moveSession(st, long, tue)).toBe(st);
    const med = P.sessionsOn(st, wed)[0];
    expect(P.sessionsOn(P.moveSession(st, med, fri), fri).map((x) => x.time)).toEqual(["AM", "PM"]);
  });
  it("swap trades days and loses nothing, across weeks too", () => {
    const st = P.initialState();
    const a = P.sessionsOn(st, sun)[0];
    const b = P.sessionsOn(st, tue)[1];
    const n = P.swapSessions(st, a, b);
    expect(P.sessionsOn(n, tue).map((x) => x.type)).toEqual(["speed", "long"]);
    expect(P.sessionsOn(n, sun).map((x) => x.type)).toEqual(["lower"]);
    const c = P.sessionsOn(st, "2027-01-04")[0];
    const m = P.swapSessions(st, a, c);
    expect(P.sessionsOn(m, sun)[0].type).toBe("upper");
    expect(P.sessionsOn(m, "2027-01-04")[0].type).toBe("long");
  });
  it("saves a week as the default for later weeks", () => {
    const st = P.initialState();
    const n = P.saveWeekAsTemplate(P.moveSession(st, P.sessionsOn(st, sun)[0], sat), W);
    expect(P.sessionsOn(n, "2027-01-09").map((x) => x.type)).toContain("long");
  });
});

describe("picks and grocery", () => {
  it("keeps picks whose slot survives a move, hides the rest from grocery", () => {
    let st = P.setSlot(P.initialState(), sun, "preRun:quick", [{ foodId: "banana" }]);
    st = P.setSlot(st, sun, "breakfast:protein", [{ foodId: "eggs" }]);
    const long = P.sessionsOn(st, sun)[0];
    const n = P.moveSession(st, long, sat);
    expect(P.groceryFor(st, W).map((g) => g.food.id).sort()).toEqual(["banana", "eggs"]);
    expect(P.groceryFor(n, W).map((g) => g.food.id)).toEqual(["eggs"]);
  });
  it("repeat last week fills every slot and never overwrites", () => {
    let st = P.initialState();
    for (const f of ["banana", "white-rice", "eggs", "spinach", "avocado", "lmnt"]) st = P.patchFood(st, f, { fav: true });
    st = P.fillFavorites(st, weekDays(W));
    const next = weekDays("2027-01-04");
    st = P.setSlot(st, next[0], "breakfast:protein", [{ foodId: "steak" }]);
    st = P.repeatLastWeek(st, next);
    expect(P.picksOn(st, next[0])["breakfast:protein"][0].foodId).toBe("steak");
    for (const d of next) for (const x of P.planFor(st, d).windows.flatMap((w) => w.slots)) expect(P.picksOn(st, d)[x.key]?.length).toBe(1);
  });
  it("default days: fill what they can, never overwrite, borrow the nearest meal, replace only uneaten", () => {
    let st = P.putCombo(P.initialState(), { id: "a", name: "A", foods: { "breakfast:complex": ["oats"], "dinner:protein": ["steak"], "lunch:protein": ["turkey"], "dinner:greens": [] } });
    expect(st.core.combos[0].foods["dinner:greens"]).toBeUndefined();
    st = P.setSlot(st, tue, "breakfast:protein", [{ foodId: "eggs", eaten: true }]);
    st = P.setSlot(st, tue, "lunch:complex", [{ foodId: "pasta" }]);
    const f = P.picksOn(P.applyCombo(st, "a", [tue]), tue);
    const id = (x: typeof f, k: string) => x[k]?.[0]?.foodId;
    expect([id(f, "breakfast:protein"), id(f, "lunch:complex"), id(f, "breakfast:complex"), id(f, "dinner:complex")]).toEqual(["eggs", "pasta", "oats", "oats"]);
    expect([id(f, "midday:protein"), id(f, "afternoon:protein"), id(f, "dinner:protein")]).toEqual(["turkey", "steak", "steak"]);
    expect(f["lunch:greens"]).toBeUndefined();
    const r = P.picksOn(P.applyCombo(st, "a", [tue], true), tue);
    expect([id(r, "breakfast:protein"), id(r, "lunch:complex")]).toEqual(["eggs", "oats"]);
    expect(P.putCombo(st, { ...st.core.combos[0], name: "B" }).core.combos.map((c) => c.name)).toEqual(["B"]);
    const gone = P.patchFood(st, "oats", { archived: true });
    expect(P.picksOn(P.applyCombo(gone, "a", [tue]), tue)["breakfast:complex"]).toBeUndefined();
  });
  it("suggested amounts need setup, fill only blanks, and respect a preferred unit", () => {
    let st = P.setSlot(P.initialState(), mon, "lunch:protein", [{ foodId: "chicken-breast" }]);
    st = P.setSlot(st, mon, "breakfast:protein", [{ foodId: "eggs", amount: { n: 1, unit: "piece" }, eaten: true }]);
    expect(P.portionsFor(st, mon)).toBeNull(); expect(P.useSuggested(st, mon)).toBe(st);
    st = P.patchCore(P.patchFood(st, "chicken-breast", { unit: "g" }), { profile: { goal: "hybrid", sex: "male", age: 40, heightIn: 70, weightLb: 180, bodyFat: 18 } as any });
    const n = P.useSuggested(st, mon), a = P.picksOn(n, mon)["lunch:protein"][0].amount!;
    expect(a.unit).toBe("g"); expect(a.n).toBeGreaterThan(60); expect(a.n).toBeLessThan(200);
    expect(P.picksOn(n, mon)["breakfast:protein"][0]).toEqual({ foodId: "eggs", amount: { n: 1, unit: "piece" }, eaten: true });
    expect(P.useSuggested(n, mon)).toBe(n);
  });
  it("everyday meals show on every day, yield to changes, and never rewrite the past", () => {
    let st = P.setSlot(P.initialState(), tue, "breakfast:complex", [{ foodId: "oats", eaten: true }]);
    st = P.setSlot(st, tue, "breakfast:protein", [{ foodId: "eggs" }]);
    st = P.setSlot(st, fri, "breakfast:protein", [{ foodId: "steak" }]);
    st = P.setUsual(st, tue, "breakfast", tue);
    const id = (d: string, k: string, x = st) => P.picksOn(x, d)[k]?.[0];
    expect(id(mon, "breakfast:protein")).toBeUndefined();
    expect([id(wed, "breakfast:protein"), id("2027-03-01", "breakfast:complex")]).toEqual([{ foodId: "eggs" }, { foodId: "oats" }]);
    expect(id(fri, "breakfast:protein")?.foodId).toBe("steak");
    expect([P.isUsual(st, wed, "breakfast"), P.isUsual(st, fri, "breakfast"), P.isUsual(st, mon, "breakfast")]).toEqual([true, false, false]);
    expect(P.groceryFor(st, W).find((g) => g.food.id === "eggs")?.count).toBe(5); // Tue to Sun, minus Friday's steak
    const off = P.setSlot(st, wed, "breakfast:protein", []);
    expect(id(wed, "breakfast:protein", off)).toBeUndefined(); expect(id(sat, "breakfast:protein", off)?.foodId).toBe("eggs");
    expect(P.picksOn(P.clearDay(st, wed), wed)["breakfast:protein"]).toEqual([]);
    const day = P.applyCombo(P.putCombo(st, { id: "r", name: "R", foods: { "breakfast:protein": ["salmon"] } }), "r", [wed, fri]);
    expect([id(wed, "breakfast:protein", day)?.foodId, id(wed, "breakfast:complex", day)?.foodId, id(fri, "breakfast:protein", day)?.foodId]).toEqual(["salmon", "oats", "steak"]);
    const stop = P.stopUsual(st, wed, "breakfast");
    expect([id(wed, "breakfast:protein", stop)?.foodId, id(sat, "breakfast:protein", stop)]).toEqual(["eggs", undefined]);
    expect(P.parseBackup(P.exportJson(st)).core.usual).toEqual(st.core.usual);
  });
  it("the default-day editor covers every slot any day can have", () => {
    const keys = new Set(allSlots().flatMap((w) => w.slots.map((s) => s.key)));
    const all: SessionType[] = ["long", "speed", "medium", "easy", "lower", "upper", "full", "mobility"];
    for (const a of [undefined, ...all]) for (const b of [undefined, ...all]) for (const n of [undefined, ...all]) for (const flip of [false, true])
      for (const w of plan([...(a ? [s(a, flip ? "PM" : "AM")] : []), ...(b ? [s(b, flip ? "AM" : "PM")] : [])], n ? [s(n)] : []).windows) for (const x of w.slots) expect(keys.has(x.key), x.key).toBe(true);
  });
  it("amounts are off by default, survive eating and re-picking, remember the unit, and clear", () => {
    let st = P.setSlot(P.initialState(), mon, "lunch:protein", [{ foodId: "eggs", eaten: true }, { foodId: "steak" }]);
    expect(st.core.trackAmounts).toBe(false);
    st = P.setAmount(st, mon, "lunch:protein", "steak", { n: 6, unit: "oz" });
    expect(P.picksOn(st, mon)["lunch:protein"]).toEqual([{ foodId: "eggs", eaten: true }, { foodId: "steak", amount: { n: 6, unit: "oz" } }]);
    expect(st.core.foods.find((f) => f.id === "steak")?.unit).toBe("oz");
    expect(P.picksOn(P.parseBackup(P.exportJson(st)), mon)).toEqual(P.picksOn(st, mon));
    st = P.setAmount(st, mon, "lunch:protein", "steak");
    expect(P.picksOn(st, mon)["lunch:protein"][1]).toEqual({ foodId: "steak" });
  });
  it("backup round-trips and rejects junk", () => {
    const st = P.setSlot(P.initialState(), mon, "lunch:protein", [{ foodId: "eggs" }]);
    expect(P.parseBackup(P.exportJson(st))).toEqual(st);
    expect(() => P.parseBackup("{}")).toThrow();
    expect(() => P.parseBackup("nope")).toThrow();
  });
});

describe("supplements", () => {
  const on = (...x: string[]) => DEFAULT_SUPPLEMENTS.map((d) => ({ ...d, on: x.includes(d.id) }));
  it("ships with everything off", () => expect(computeDoses([s("long")], DEFAULT_SUPPLEMENTS)).toEqual([]));
  it("Fuel only when a run is estimated at 60+ min", () => {
    expect(computeDoses([s("long", "AM", { miles: 8 })], on("m-fuel"))).toHaveLength(1);
    expect(computeDoses([s("medium", "AM", { miles: 5 })], on("m-fuel"))).toHaveLength(0);
  });
  it("whey on training days; creatine daily, falling back to breakfast on rest days", () => {
    expect(computeDoses([], on("m-whey", "m-creatine")).map((d) => [d.supplementId, d.time])).toEqual([["m-creatine", "breakfast"]]);
    expect(computeDoses([s("upper")], on("m-whey", "m-creatine")).every((d) => d.time === "recovery")).toBe(true);
  });
  it("splits the multivitamin and totals its magnesium", () => {
    const d = computeDoses([], on("m-multi", "m-sleep"));
    expect(d.map((x) => x.time)).toEqual(["breakfast", "dinner", "bed"]);
    expect(d.reduce((n, x) => n + x.magnesiumMg, 0)).toBe(350);
  });
});
