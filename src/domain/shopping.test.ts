import { describe, expect, it } from "vitest";
import { DEFAULT_FOODS } from "./defaults";
import { SECTIONS, bySection, listText, sectionOrder, shoppingList, type Aisles, type Eaten } from "./shopping";
import type { Food } from "./types";
import * as P from "../state/planner";

const A: Aisles = { order: [], items: {} };
const f = (id: string) => DEFAULT_FOODS.find((x) => x.id === id)!;
const eat = (id: string, n?: number, unit: "oz" | "piece" | "cup" | "g" | "tbsp" = "oz", times = 1): Eaten[] => Array.from({ length: times }, () => ({ food: f(id), suggested: n === undefined ? undefined : { n, unit } }));
const qty = (e: Eaten[], key: string) => shoppingList(e, A).find((i) => i.key === key)?.qty;

describe("shopping list", () => {
  it("turns portions into what you'd buy", () => {
    expect(qty(eat("chicken-breast", 7, "oz", 3), "chicken-breast")).toBe("1.75 lb"); // 21 oz cooked is 28 oz raw
    expect(qty(eat("eggs", 3, "piece", 4), "eggs")).toBe("1 dozen");
    expect(qty(eat("eggs", 3, "piece", 5), "eggs")).toBe("2 dozen");
    expect(qty(eat("banana", 1.5, "piece", 3), "banana")).toBe("5");
    expect(qty(eat("white-rice", 1.5, "cup", 4), "white-rice")).toBe("1 lb");
    expect(qty(eat("spinach", 2, "cup", 3), "spinach")).toBe("2 x 5 oz tubs");
    expect(qty(eat("sourdough-bread", 2, "piece", 3), "sourdough-bread")).toBe("1 loaf");
  });
  it("adds both kinds of egg together, and splits toast + honey into two things", () => {
    const l = shoppingList([...eat("eggs", 3, "piece", 3), ...eat("whole-eggs", 2, "piece", 2)], A);
    expect(l).toHaveLength(1); expect(l[0]).toMatchObject({ qty: "2 dozen", meals: 5, foodIds: ["eggs", "whole-eggs"] });
    expect(shoppingList(eat("white-toast-honey", 2, "piece"), A).map((i) => i.name)).toEqual(["Honey", "White bread"]);
  });
  it("uses a recorded amount over a suggestion, converts grams, and copes with neither", () => {
    expect(qty([{ food: f("salmon"), recorded: { n: 340, unit: "g" }, suggested: { n: 5, unit: "oz" } }], "salmon")).toBe("1 lb");
    expect(qty(eat("salmon"), "salmon")).toBe("0.5 lb");
    expect(qty([{ food: f("banana"), recorded: { n: 2, unit: "serving" } }], "banana")).toBe("1");
  });
  it("covers every built-in food with a sensible amount for one normal serving", () => {
    for (const food of DEFAULT_FOODS) for (const i of shoppingList([{ food }], A)) { expect(SECTIONS).toContain(i.section); expect(i.qty, food.name).toMatch(/^\d/); expect(i.name).not.toMatch(/undefined/); expect(i.qty).not.toMatch(/serving/); }
  });
  it("handles the user's own foods", () => {
    const own = (name: string, macro: Food["macro"], facts?: Food["facts"]): Eaten => ({ food: { id: "c-" + name, name, macro, facts } });
    const l = shoppingList([own("Cottage Cheese", "protein", { unit: "cup", carbs: 8, protein: 25, fat: 5 }), own("Frozen Mango", "quick"), own("Shrimp", "protein"), own("Shrimp", "protein"), own("Kiwi", "greens"), own("Almond Butter", "fat")], A);
    expect(Object.fromEntries(l.map((i) => [i.name, [i.section, i.qty]]))).toEqual({ "Cottage Cheese": ["dairy", "1 cup"], "Frozen Mango": ["frozen", "1 serving"], Shrimp: ["meat", "2 servings"], Kiwi: ["produce", "1 serving"], "Almond Butter": ["pantry", "1 serving"] });
  });
  it("follows the user's section order and moved items", () => {
    const a: Aisles = { order: ["dairy", "meat"], items: { banana: "other" } };
    const l = shoppingList([...eat("banana", 1, "piece"), ...eat("salmon", 6), ...eat("eggs", 3, "piece")], a);
    expect(bySection(l, a).map((g) => g.section)).toEqual(["dairy", "meat", "other"]);
    expect(new Set(sectionOrder(a)).size).toBe(SECTIONS.length);
    expect(listText(l, a)).toBe("Dairy and eggs\n- Eggs: 1 dozen\n\nMeat and seafood\n- Salmon fillet: 0.5 lb\n\nEverything else\n- Bananas: 1");
  });
  it("builds from a real week, and check marks stay put", () => {
    const W = "2026-12-28";
    let st = P.initialState();
    const key = (d: string) => P.planFor(st, d).windows.flatMap((w) => w.slots).find((s) => s.macros[0] === "protein")!.key;
    for (const d of ["2026-12-28", "2026-12-29", "2026-12-30"]) st = P.setSlot(st, d, key(d), [{ foodId: "chicken-breast" }]);
    expect(P.shoppingFor(st, W)).toMatchObject([{ key: "chicken-breast", meals: 3, checked: false }]);
    st = P.toggleGrocery(st, W, "chicken-breast");
    expect(P.shoppingFor(st, W)[0].checked).toBe(true);
    expect(P.moveSection(P.moveSection(st, 1, -1), 0, -1).core.aisles.order.slice(0, 2)).toEqual(["meat", "produce"]);
  });
});
