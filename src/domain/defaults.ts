import { DEFAULT_ASK } from "./send";
import type { CoreData, Food, Macro, SessionTargets, SessionType, Supplement, TemplateEntry } from "./types";

export const SESSION_NAMES: Record<SessionType, string> = {
  long: "Long Run", speed: "Speed / Intervals", medium: "Medium / Aerobic", easy: "Easy / Recovery",
  lower: "Heavy Lower", upper: "Upper Push / Pull", full: "Full Body / Carries", mobility: "Mobility / PRI",
};
export const SESSION_SHORT: Record<SessionType, string> = {
  long: "Long", speed: "Speed", medium: "Medium", easy: "Easy",
  lower: "Lower", upper: "Upper", full: "Full body", mobility: "Mobility",
};
export const MACRO_NAMES: Record<Macro, string> = {
  quick: "Quick carb", complex: "Complex carb", protein: "Lean protein",
  greens: "Fiber / greens", fat: "Healthy fat", electrolytes: "Electrolytes",
};
export const MACROS = Object.keys(MACRO_NAMES) as Macro[];

export const DEFAULT_TARGETS: Record<SessionType, SessionTargets> = {
  long: { miles: 8, notes: "Warm up walk/jog, then steady maintainable pace. Open up on downhills and flats." },
  speed: { miles: 3.1, pace: "7:30/mi", notes: "7 min warmup at 9:30/mi. 8–10 x 1 min at 7:30/mi, 1 min recovery at 9:30/mi." },
  medium: { miles: 5, hr: "140–150", notes: "5 min warmup at 9:30/mi, then hold the HR zone." },
  easy: { miles: 3, hr: "Low", notes: "Flush run." },
  lower: { notes: "" },
  upper: { notes: "" },
  full: { notes: "Anterior-loaded + carries." },
  mobility: { notes: "PRI / decompression." },
};

/** 0 = Monday. Hard days stacked together, Saturday clear before the long run. */
export const DEFAULT_TEMPLATE: TemplateEntry[] = [
  { dow: 0, type: "upper", time: "PM" },
  { dow: 1, type: "speed", time: "AM" },
  { dow: 1, type: "lower", time: "PM" },
  { dow: 2, type: "medium", time: "AM" },
  { dow: 3, type: "medium", time: "AM" },
  { dow: 3, type: "full", time: "PM" },
  { dow: 4, type: "medium", time: "AM" },
  { dow: 5, type: "mobility", time: "AM" },
  { dow: 6, type: "long", time: "AM" },
];

const BANK: Record<Macro, string[]> = {
  quick: ["Plain Bagel", "Sourdough Bagel", "White Toast + Honey", "Banana", "English Muffin", "Rice Cakes", "Dates"],
  complex: ["White Rice", "Russet Potatoes", "Gold Potatoes", "Sweet Potatoes", "Sourdough Bread", "Oats", "Pasta", "Quinoa"],
  protein: ["Chicken Breast", "Chicken Thighs", "Ground Beef (90/10)", "Eggs", "Egg Whites", "Salmon", "Greek Yogurt", "Steak", "Whey Protein", "Turkey"],
  greens: ["Broccoli", "Spinach", "Asparagus", "Mixed Greens", "Berries", "Green Beans", "Bell Peppers"],
  fat: ["Avocado", "Olive Oil", "Butter", "Almonds", "Walnuts", "Peanut Butter", "Whole Eggs"],
  electrolytes: ["LMNT", "Salt + Lemon Water", "Coconut Water", "Sports Drink"],
};
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const DEFAULT_FOODS: Food[] = (Object.entries(BANK) as [Macro, string[]][]).flatMap(([macro, names]) =>
  names.map((name) => ({ id: slug(name), name, macro, ...(name === "LMNT" ? { magnesiumMg: 60 } : {}) })),
);

const P = "https://www.livemomentous.com/products/";
/**
 * Momentous catalog. Servings and timing follow the product pages as read on 2026-12-28.
 * Everything ships OFF; turning an item on is the user's call.
 */
export const DEFAULT_SUPPLEMENTS: Supplement[] = [
  { id: "m-creatine", name: "Creatine", serving: "1 scoop (5 g)", times: ["recovery"], when: "daily", url: P + "creatine-monohydrate",
    label: "Daily. Consistency matters more than timing. Can raise creatinine on kidney blood work." },
  { id: "m-whey", name: "Whey Protein Isolate", serving: "1 scoop (20 g protein)", times: ["recovery"], when: "training", url: P + "essential-whey-protein",
    label: "Post-workout, or any time to reach daily protein. Contains milk." },
  { id: "m-omega3", name: "Omega-3", serving: "2 softgels (1,600 mg EPA + DHA)", times: ["breakfast"], when: "daily", url: P + "omega-3",
    label: "Daily with food, ideally a meal with fat. Contains fish." },
  { id: "m-multi", name: "Essential Multivitamin", serving: "2 capsules", times: ["breakfast", "dinner"], when: "daily", url: P + "essential-multivitamin", magnesiumMg: 75,
    label: "4 capsules a day with food: 2 morning, 2 evening. Contains biotin (100 mcg)." },
  { id: "m-fuel", name: "Fuel", serving: "1 scoop per hour (28 g carb, 300 mg sodium)", times: ["during"], when: "long60", url: P + "fuel", magnesiumMg: 100,
    label: "In 16 oz water, 1 scoop per hour of hard work lasting 60+ min." },
  { id: "m-collagen", name: "Collagen Shot", serving: "1 packet (10 g collagen)", times: ["pre"], when: "daily", url: P + "collagen-shot",
    label: "Daily, 30–60 min before training. Rest days too." },
  { id: "m-sleep", name: "Nightly Sleep", serving: "3 capsules", times: ["bed"], when: "daily", url: P + "nightly-sleep", magnesiumMg: 200,
    label: "30–60 min before bed. Magnesium, L-theanine, apigenin. No melatonin." },
  { id: "m-threonate", name: "Magnesium L-Threonate", serving: "3 capsules", times: ["bed"], when: "daily", url: P + "magnesium-threonate", magnesiumMg: 145,
    label: "30–60 min before bed, every night." },
].map((s) => ({ ...s, brand: "Momentous", on: false }) as Supplement);

/** Momentous' own core bundle: protein, creatine, omega-3. */
export const MOMENTOUS_THREE = ["m-whey", "m-creatine", "m-omega3"];

export const defaultCore = (): CoreData => ({
  v: 1,
  targets: structuredClone(DEFAULT_TARGETS),
  template: structuredClone(DEFAULT_TEMPLATE),
  foods: structuredClone(DEFAULT_FOODS),
  combos: [],
  supplements: structuredClone(DEFAULT_SUPPLEMENTS),
  profile: null, program: null, body: [], exercises: [], setupDone: false, tourDone: false, maxes: {}, checklistHidden: false, trackAmounts: false, portionSize: "standard", usual: {}, aisles: { order: [], items: {} }, sendTo: { app: null, ask: DEFAULT_ASK },
});
