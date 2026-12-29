/** Turns what's planned to be eaten into what to buy: raw weights, counts and packages, grouped by store section. Pure. */
import { factsFor } from "./nutrition";
import type { Amount, AmountUnit, Food } from "./types";

export const SECTION_NAMES = {
  produce: "Produce", meat: "Meat and seafood", dairy: "Dairy and eggs", bread: "Bread and bakery", grains: "Rice, pasta and oats",
  pantry: "Oils, nuts and spreads", frozen: "Frozen", drinks: "Drinks", supps: "Protein and electrolytes", other: "Everything else",
} as const;
export type Section = keyof typeof SECTION_NAMES;
export const SECTIONS = Object.keys(SECTION_NAMES) as Section[];
export interface Aisles { order: Section[]; items: Record<string, Section> }

/** One thing to buy. `per` = purchase units needed for one eaten unit (the unit in nutrition.ts). */
interface Buy { key: string; name: string; section: Section; per: number; unit: "lb" | "oz" | "" | string; step: number; plural?: string; staple?: boolean }
const lb = (key: string, name: string, section: Section, per: number, step = 0.25): Buy => ({ key, name, section, per, unit: "lb", step });
const count = (key: string, name: string, section: Section, per = 1): Buy => ({ key, name, section, per, unit: "", step: 1 });
const pack = (key: string, name: string, section: Section, size: number, unit: string, plural: string, staple = false): Buy => ({ key, name, section, per: 1 / size, unit, step: 1, plural, staple });
/** Meat loses about a quarter of its weight in cooking (USDA cooking yields). */
export const RAW_LB_PER_COOKED_OZ = 1 / 0.75 / 16;
const meat = (key: string, name: string) => lb(key, name, "meat", RAW_LB_PER_COOKED_OZ);

const B: Record<string, Buy[]> = {
  "plain-bagel": [count("plain-bagel", "Plain bagels", "bread")], "sourdough-bagel": [count("sourdough-bagel", "Sourdough bagels", "bread")],
  "white-toast-honey": [pack("white-toast-honey", "White bread", "bread", 18, "loaf", "loaves"), pack("honey", "Honey", "pantry", 36, "bottle", "bottles", true)],
  banana: [count("banana", "Bananas", "produce")], "english-muffin": [pack("english-muffin", "English muffins", "bread", 6, "pack of 6", "packs of 6")],
  "rice-cakes": [pack("rice-cakes", "Rice cakes", "grains", 14, "pack", "packs")], dates: [lb("dates", "Dates", "produce", 24 / 454, 0.5)],
  "white-rice": [lb("white-rice", "White rice, dry", "grains", 0.14, 0.5)], quinoa: [lb("quinoa", "Quinoa, dry", "grains", 0.125, 0.5)], pasta: [lb("pasta", "Pasta, dry", "grains", 0.125, 0.5)], oats: [lb("oats", "Oats", "grains", 81 / 454, 0.5)],
  "russet-potatoes": [count("russet-potatoes", "Russet potatoes, medium", "produce")], "gold-potatoes": [count("gold-potatoes", "Gold potatoes, medium", "produce")], "sweet-potatoes": [count("sweet-potatoes", "Sweet potatoes, medium", "produce")],
  "sourdough-bread": [pack("sourdough-bread", "Sourdough bread", "bread", 12, "loaf", "loaves")],
  "chicken-breast": [meat("chicken-breast", "Chicken breast")], "chicken-thighs": [meat("chicken-thighs", "Chicken thighs, boneless")], "ground-beef-90-10": [meat("ground-beef-90-10", "Ground beef, 90/10")],
  salmon: [meat("salmon", "Salmon fillet")], steak: [meat("steak", "Steak, lean cut")], turkey: [meat("turkey", "Turkey breast")],
  eggs: [pack("eggs", "Eggs", "dairy", 12, "dozen", "dozen")], "whole-eggs": [pack("eggs", "Eggs", "dairy", 12, "dozen", "dozen")],
  "egg-whites": [pack("egg-whites", "Liquid egg whites", "dairy", 2, "16 oz carton", "16 oz cartons")], "greek-yogurt": [pack("greek-yogurt", "Greek yogurt, nonfat", "dairy", 3.7, "32 oz tub", "32 oz tubs")],
  "whey-protein": [pack("whey-protein", "Whey protein", "supps", 30, "tub", "tubs", true)],
  broccoli: [lb("broccoli", "Broccoli", "produce", 0.4, 0.5)], asparagus: [pack("asparagus", "Asparagus", "produce", 2, "bunch", "bunches")], "green-beans": [lb("green-beans", "Green beans", "produce", 0.33, 0.5)],
  spinach: [pack("spinach", "Spinach", "produce", 4.7, "5 oz tub", "5 oz tubs")], "mixed-greens": [pack("mixed-greens", "Mixed greens", "produce", 3.9, "5 oz tub", "5 oz tubs")],
  berries: [pack("berries", "Berries", "produce", 2.2, "12 oz pack", "12 oz packs")], "bell-peppers": [count("bell-peppers", "Bell peppers", "produce")],
  avocado: [count("avocado", "Avocados", "produce")], "olive-oil": [pack("olive-oil", "Olive oil", "pantry", 33, "bottle", "bottles", true)], butter: [pack("butter", "Butter", "dairy", 32, "1 lb pack", "1 lb packs", true)],
  almonds: [{ key: "almonds", name: "Almonds", section: "pantry", per: 1, unit: "oz", step: 1 }], walnuts: [{ key: "walnuts", name: "Walnuts", section: "pantry", per: 1, unit: "oz", step: 1 }],
  "peanut-butter": [pack("peanut-butter", "Peanut butter", "pantry", 28, "16 oz jar", "16 oz jars", true)],
  lmnt: [{ ...count("lmnt", "LMNT packets", "supps"), staple: true }], "salt-lemon-water": [count("salt-lemon-water", "Lemons", "produce", 0.5)],
  "coconut-water": [pack("coconut-water", "Coconut water", "drinks", 4.2, "1 liter carton", "1 liter cartons")], "sports-drink": [pack("sports-drink", "Sports drink", "drinks", 3.5, "28 oz bottle", "28 oz bottles")],
};

/** Best guess for foods the user added. They can move any item. */
const GUESS: [RegExp, Section][] = [
  [/frozen/i, "frozen"], [/protein powder|whey|casein|electrolyte|gel\b|gels\b/i, "supps"], [/juice|drink|soda|kombucha|water$/i, "drinks"],
  [/peanut butter|almond butter|nut butter|oil|nuts?\b|seeds?\b|honey|jam|syrup|granola bar|\bbars?\b/i, "pantry"],
  [/chicken|beef|pork|fish|tuna|shrimp|cod|tilapia|bison|lamb|ham\b|bacon|sausage|jerky|salmon|turkey|steak/i, "meat"],
  [/milk|cheese|yogurt|egg|butter|kefir|cream/i, "dairy"], [/bread|bagel|muffin|tortilla|wrap|bun|pita|roll|waffle/i, "bread"], [/rice|pasta|noodle|oat|cereal|granola|quinoa|couscous|cracker|pretzel/i, "grains"],
];
const guess = (f: Food): Section => GUESS.find(([r]) => r.test(f.name))?.[1] ?? ({ quick: "produce", complex: "grains", protein: "meat", greens: "produce", fat: "pantry", electrolytes: "supps" } as const)[f.macro];

/** One serving when nothing better is known. */
const TYPICAL: Record<AmountUnit, number> = { g: 100, oz: 5, cup: 1, tbsp: 1, piece: 1, scoop: 1, serving: 1 };
export interface Eaten { food: Food; recorded?: Amount; suggested?: Amount }
export interface ShopItem { key: string; name: string; section: Section; qty: string; meals: number; staple: boolean; foodIds: string[] }

const up = (n: number, step: number) => Math.max(step, Math.ceil(n / step - 1e-6) * step);
const tidy = (n: number) => String(Math.round(n * 100) / 100);

export function shoppingList(eaten: Eaten[], aisles: Aisles): ShopItem[] {
  const out = new Map<string, { buy: Buy; need: number; meals: number; foodIds: Set<string> }>();
  const own = new Map<string, { food: Food; totals: Partial<Record<AmountUnit, number>>; meals: number }>();
  for (const { food, recorded, suggested } of eaten) {
    const table = B[food.id], facts = factsFor(food);
    if (table) {
      // The table is written against the built-in unit, so label edits in another unit fall back to a typical amount.
      const base = factsFor({ ...food, facts: undefined })!;
      const usable = [recorded, suggested].map((a) => a && toUnit(a, base.unit, base.grams)).find((n) => n !== undefined);
      const n = usable ?? (/egg/.test(food.id) && base.unit === "piece" ? 3 : TYPICAL[base.unit]);
      for (const buy of table) {
        const e = out.get(buy.key) ?? { buy, need: 0, meals: 0, foodIds: new Set<string>() };
        e.need += n * buy.per; e.meals++; e.foodIds.add(food.id); out.set(buy.key, e);
      }
    } else {
      const e = own.get(food.id) ?? { food, totals: {}, meals: 0 };
      const a = recorded ?? suggested ?? (facts ? { n: TYPICAL[facts.unit], unit: facts.unit } : { n: 1, unit: "serving" as const });
      e.totals[a.unit] = (e.totals[a.unit] ?? 0) + a.n; e.meals++; own.set(food.id, e);
    }
  }
  const items: ShopItem[] = [...out.values()].map(({ buy, need, meals, foodIds }) => {
    const n = up(need, buy.step);
    return { key: buy.key, name: buy.name, section: aisles.items[buy.key] ?? buy.section, qty: `${tidy(n)}${buy.unit ? `${/^\d/.test(buy.unit) ? " x" : ""} ${n > 1 && buy.plural ? buy.plural : buy.unit}` : ""}`, meals, staple: !!buy.staple, foodIds: [...foodIds] };
  });
  const word: Record<AmountUnit, [string, string]> = { g: ["g", "g"], oz: ["oz", "oz"], cup: ["cup", "cups"], tbsp: ["tbsp", "tbsp"], piece: ["", ""], scoop: ["scoop", "scoops"], serving: ["serving", "servings"] };
  for (const { food, totals, meals } of own.values())
    items.push({ key: food.id, name: food.name, section: aisles.items[food.id] ?? guess(food), meals, staple: false, foodIds: [food.id],
      qty: (Object.entries(totals) as [AmountUnit, number][]).map(([u, n]) => { const t = u === "piece" ? Math.ceil(n) : n; return `${tidy(t)} ${word[u][t > 1 ? 1 : 0]}`.trim(); }).join(" + ") });
  return items.sort((a, b) => a.name.localeCompare(b.name));
}
function toUnit(a: Amount, unit: AmountUnit, grams?: number): number | undefined {
  if (a.unit === unit) return a.n;
  if (!grams) return undefined;
  return a.unit === "g" ? a.n / grams : a.unit === "oz" ? (a.n * 28.35) / grams : undefined;
}

/** Saved order first, then any section it doesn't know about. */
export const sectionOrder = (a: Aisles): Section[] => [...a.order.filter((s) => SECTIONS.includes(s)), ...SECTIONS.filter((s) => !a.order.includes(s))];
export const bySection = (items: ShopItem[], a: Aisles) => sectionOrder(a).map((s) => ({ section: s, items: items.filter((i) => i.section === s) })).filter((g) => g.items.length);

/** Plain text that reads well in Notes, a text message or a shopping assistant. */
export const listText = (items: ShopItem[], a: Aisles) =>
  bySection(items, a).map((g) => `${SECTION_NAMES[g.section]}\n${g.items.map((i) => `- ${i.name}: ${i.qty}`).join("\n")}`).join("\n\n");
