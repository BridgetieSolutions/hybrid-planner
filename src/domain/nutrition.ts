import type { AmountUnit, Food, FoodFacts } from "./types";

/**
 * Per ONE unit: carbs, protein, fat in grams. Rounded typical values from USDA FoodData Central.
 * Meat, fish, rice, pasta, quinoa and potatoes are cooked weights; oats are dry.
 * grams = weight of one unit, used to convert when someone records in g or oz.
 */
type Row = [unit: AmountUnit, grams: number, carbs: number, protein: number, fat: number, step: number, max: number, note?: string];
const T: Record<string, Row> = {
  "plain-bagel": ["piece", 105, 55, 11, 1.7, 0.5, 1.5], "sourdough-bagel": ["piece", 105, 55, 11, 1.5, 0.5, 1.5],
  "white-toast-honey": ["piece", 39, 25, 2.4, 1, 1, 4, "slice + 2 tsp honey"], banana: ["piece", 118, 27, 1.3, 0.4, 0.5, 2],
  "english-muffin": ["piece", 57, 26, 5, 1, 0.5, 3], "rice-cakes": ["piece", 9, 7.3, 0.7, 0.3, 1, 6], dates: ["piece", 24, 18, 0.4, 0, 1, 5],
  "white-rice": ["cup", 158, 45, 4.3, 0.4, 0.25, 2.5, "cooked"], "russet-potatoes": ["piece", 173, 37, 4.5, 0.2, 0.5, 2.5, "medium"], "gold-potatoes": ["piece", 150, 30, 3, 0.2, 0.5, 3, "medium"],
  "sweet-potatoes": ["piece", 130, 27, 2.6, 0.2, 0.5, 3, "medium"], "sourdough-bread": ["piece", 50, 23, 4.5, 1, 0.5, 4, "slice"], oats: ["cup", 81, 55, 11, 5.5, 0.25, 1.25, "dry"],
  pasta: ["cup", 140, 43, 8, 1.3, 0.25, 2.5, "cooked"], quinoa: ["cup", 185, 39, 8, 3.6, 0.25, 2.5, "cooked"],
  "chicken-breast": ["oz", 28.35, 0, 8.8, 1, 0.5, 9, "cooked"], "chicken-thighs": ["oz", 28.35, 0, 7.4, 3, 0.5, 9, "cooked"], "ground-beef-90-10": ["oz", 28.35, 0, 7.4, 3.3, 0.5, 9, "cooked"],
  eggs: ["piece", 50, 0.5, 6.3, 5, 1, 4], "egg-whites": ["cup", 243, 1.8, 26.5, 0.4, 0.25, 1.5], salmon: ["oz", 28.35, 0, 6.6, 3.5, 0.5, 9, "cooked"], "greek-yogurt": ["cup", 245, 9, 25, 1, 0.25, 2, "nonfat"],
  steak: ["oz", 28.35, 0, 8, 2.5, 0.5, 9, "cooked"], "whey-protein": ["scoop", 25, 1, 20, 0.5, 0.5, 2], turkey: ["oz", 28.35, 0, 8.5, 0.5, 0.5, 9, "cooked"],
  broccoli: ["cup", 156, 11, 3.7, 0.6, 0.5, 3], spinach: ["cup", 30, 1.1, 0.9, 0.1, 0.5, 5, "raw"], asparagus: ["cup", 180, 7.4, 4.3, 0.4, 0.5, 3], "mixed-greens": ["cup", 36, 1.5, 0.6, 0.1, 0.5, 5, "raw"],
  berries: ["cup", 150, 17, 1.2, 0.6, 0.5, 2], "green-beans": ["cup", 125, 10, 2.4, 0.4, 0.5, 3], "bell-peppers": ["cup", 149, 9, 1.4, 0.4, 0.5, 3],
  avocado: ["piece", 150, 13, 3, 22, 0.25, 1], "olive-oil": ["tbsp", 13.5, 0, 0, 13.5, 0.5, 2], butter: ["tbsp", 14, 0, 0.1, 11.5, 0.5, 2], almonds: ["oz", 28.35, 6, 6, 14, 0.5, 2.5], walnuts: ["oz", 28.35, 4, 4.3, 18.5, 0.5, 2],
  "peanut-butter": ["tbsp", 16, 3.5, 3.6, 8, 0.5, 4], "whole-eggs": ["piece", 50, 0.5, 6.3, 5, 1, 4],
  lmnt: ["serving", 6, 0, 0, 0, 1, 1, "packet"], "salt-lemon-water": ["serving", 0, 1, 0, 0, 1, 1], "coconut-water": ["cup", 240, 9, 1.7, 0.5, 0.5, 2], "sports-drink": ["cup", 240, 14, 0, 0, 0.5, 2.5],
};
const STEP: Record<AmountUnit, number> = { g: 5, oz: 0.5, cup: 0.25, tbsp: 0.5, piece: 0.5, scoop: 0.5, serving: 0.5 };

/** The user's own label numbers win over the built-in table. */
export function factsFor(food: Food): FoodFacts | undefined {
  if (food.facts) return food.facts;
  const r = T[food.id];
  return r && { unit: r[0], grams: r[1] || undefined, carbs: r[2], protein: r[3], fat: r[4], step: r[5], max: r[6], note: r[7] };
}
export const stepOf = (f: FoodFacts) => f.step ?? STEP[f.unit];
