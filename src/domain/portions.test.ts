import { describe, expect, it } from "vitest";
import { DEFAULT_FOODS } from "./defaults";
import { computeDayNutrition } from "./engine";
import { factsFor } from "./nutrition";
import { PORTION_RULES, dayTargets, inUnit, suggestPortions } from "./portions";
import type { DayPicks, Food, Profile, Session, SessionType, TimeSlot } from "./types";

const base = { goal: "hybrid", sex: "male", age: 40, heightIn: 70, weightLb: 180, bodyFat: 18 } as Profile;
const s = (type: SessionType, time: TimeSlot = "AM", miles?: number): Session => ({ id: type, date: "2026-12-28", type, time, miles });
const fill = (plan: ReturnType<typeof computeDayNutrition>, by: Record<string, string>): DayPicks => Object.fromEntries(plan.windows.flatMap((w) => w.slots.map((x) => [x.key, by[x.macros[0]] ? [{ foodId: by[x.macros[0]] }] : []])));
const usual = { quick: "banana", complex: "white-rice", protein: "chicken-breast", greens: "broccoli", fat: "olive-oil", electrolytes: "lmnt" };

function totals(picks: DayPicks, r: ReturnType<typeof suggestPortions>, foods: Food[] = DEFAULT_FOODS) {
  const t = { carbs: 0, protein: 0, fat: 0 };
  for (const [k, list] of Object.entries(picks)) for (const p of list) { const n = r.amounts[k]?.[p.foodId]?.n; const f = factsFor(foods.find((x) => x.id === p.foodId)!)!; if (n) for (const m of ["carbs", "protein", "fat"] as const) t[m] += n * f[m]; }
  return t;
}

describe("nutrition table", () => {
  it("covers every built-in food, with numbers that fit its weight", () => {
    for (const f of DEFAULT_FOODS) { const x = factsFor(f); expect(x, f.name).toBeTruthy(); if (x!.grams) expect(x!.carbs + x!.protein + x!.fat, f.name).toBeLessThanOrEqual(x!.grams); }
  });
});

describe("daily targets", () => {
  const kg = 180 / 2.2046;
  const rest = dayTargets(base, [], []), run = dayTargets(base, [s("medium", "AM", 6)], []), long = dayTargets(base, [s("long", "AM", 14)], []);
  it("carbs climb with training and stay inside published ranges", () => {
    expect(rest.carbs).toBeLessThan(run.carbs); expect(run.carbs).toBeLessThan(long.carbs);
    expect(rest.carbs / kg).toBeGreaterThan(2.5); expect(rest.carbs / kg).toBeLessThan(5);
    expect(long.carbs / kg).toBeGreaterThan(5); expect(long.carbs / kg).toBeLessThanOrEqual(8);
    expect(dayTargets(base, [], [s("long")]).carbs).toBeGreaterThan(rest.carbs);
  });
  it("works for very different people, never under a safe floor", () => {
    for (const sex of ["male", "female"] as const) for (const weightLb of [95, 130, 180, 260, 400]) for (const age of [18, 45, 80]) for (const bodyFat of [undefined, 12, 30, 45]) for (const size of ["smaller", "standard", "larger"] as const) {
      const p = { ...base, sex, weightLb, age, bodyFat, heightIn: 66 } as Profile, k = weightLb / 2.2046, t = dayTargets(p, [], [], size);
      const resting = bodyFat ? 370 + 21.6 * k * (1 - bodyFat / 100) : 10 * k + 6.25 * 66 * 2.54 - 5 * age + (sex === "male" ? 5 : -161);
      expect(t.carbs * 4 + t.protein * 4 + t.fat * 9, JSON.stringify([sex, weightLb, age, bodyFat, size])).toBeGreaterThan(resting * 1.1);
    }
  });
  it("size setting moves carbs and fat, not protein", () => {
    const a = dayTargets(base, [], [], "smaller"), b = dayTargets(base, [], [], "larger");
    expect(a.carbs).toBeLessThan(b.carbs); expect(a.protein).toBe(b.protein);
  });
});

describe("portions", () => {
  const cases: [string, Session[], Session[]][] = [["rest", [], []], ["run", [s("medium", "AM", 5)], []], ["lift", [s("upper", "PM")], []], ["double", [s("speed", "AM", 4), s("lower", "PM")], [s("long")]], ["long", [s("long", "AM", 12)], []]];
  it.each(cases)("%s day: never far over target, enough protein per meal, and the gap is honest", (_n, a, b) => {
    const plan = computeDayNutrition(a, b), picks = fill(plan, usual), t = dayTargets(base, a, b), r = suggestPortions(plan, picks, DEFAULT_FOODS, t), got = totals(picks, r);
    expect(got.carbs).toBeLessThan(t.carbs * 1.1); expect(got.fat).toBeLessThan(t.fat * 1.1);
    expect(got.protein).toBeGreaterThan(t.protein * 0.85); expect(got.protein / t.kg).toBeLessThan(2.6);
    expect(Math.abs(got.carbs + r.gap.carbs - t.carbs)).toBeLessThan(t.carbs * 0.1 + 1);
    for (const [k, m] of Object.entries(r.amounts)) if (k.endsWith(":protein")) expect(Object.values(m)[0].n * 8.8, k).toBeGreaterThan(17);
  });
  it("pre-run stays small", () => { const pl = computeDayNutrition([s("long", "AM", 14)], []); expect(suggestPortions(pl, { "preRun:quick": [{ foodId: "plain-bagel" }] }, DEFAULT_FOODS, dayTargets(base, [s("long", "AM", 14)], [])).amounts["preRun:quick"]["plain-bagel"].n).toBeLessThanOrEqual(1); });
  const plan = computeDayNutrition([s("long", "AM", 12)], []);
  const t = dayTargets(base, [s("long", "AM", 12)], []);
  it("a High slot gets more than a Light one, and two foods share a slot", () => {
    const one = suggestPortions(plan, fill(plan, usual), DEFAULT_FOODS, t).amounts;
    expect(one["breakfast:complex"]["white-rice"].n).toBeGreaterThan(one["dinner:complex"]["white-rice"].n);
    const picks = { ...fill(plan, usual), "breakfast:complex": [{ foodId: "white-rice" }, { foodId: "oats" }] };
    expect(suggestPortions(plan, picks, DEFAULT_FOODS, t).amounts["breakfast:complex"]["white-rice"].n).toBeLessThan(one["breakfast:complex"]["white-rice"].n);
  });
  it("every suggestion for every food is a servable amount", () => {
    for (const p of [{ ...base, weightLb: 100, sex: "female" as const }, base, { ...base, weightLb: 300 }]) for (const [, a, b] of cases) {
      const pl = computeDayNutrition(a, b), tt = dayTargets(p, a, b);
      for (const f of DEFAULT_FOODS) { const picks = Object.fromEntries(pl.windows.flatMap((w) => w.slots.filter((x) => x.macros.includes(f.macro)).map((x) => [x.key, [{ foodId: f.id }]])));
        for (const m of Object.values(suggestPortions(pl, picks, DEFAULT_FOODS, tt).amounts)) for (const x of Object.values(m)) { expect(x.n, f.name).toBeGreaterThan(0); expect(x.n, f.name).toBeLessThanOrEqual(factsFor(f)!.max!); } }
    }
  });
  it("custom foods wait for label numbers, then join in", () => {
    const mine: Food = { id: "x", name: "Bar", macro: "protein" }, picks = { "breakfast:protein": [{ foodId: "x" }] };
    expect(suggestPortions(plan, picks, [mine], t).amounts).toEqual({});
    expect(suggestPortions(plan, picks, [{ ...mine, facts: { unit: "piece", carbs: 20, protein: 20, fat: 7 } }], t).amounts["breakfast:protein"].x.unit).toBe("piece");
  });
  it("converts to grams and ounces only when it knows the weight", () => {
    const rice = factsFor(DEFAULT_FOODS.find((f) => f.id === "white-rice")!)!;
    expect(inUnit({ n: 1, unit: "cup" }, "g", rice)).toEqual({ n: 160, unit: "g" }); expect(inUnit({ n: 1, unit: "cup" }, "oz", rice)?.n).toBe(5.5);
    expect(inUnit({ n: 1, unit: "cup" }, "scoop", rice)).toBeUndefined();
  });
  it("size table is sane", () => expect(PORTION_RULES.size.smaller).toBeGreaterThanOrEqual(0.85));
});
