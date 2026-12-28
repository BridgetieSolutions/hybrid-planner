import { FUEL_RULES, LEVELS, WINDOW_LABELS } from "./fuelRules";
import { SESSION_NAMES } from "./defaults";
import type { DayPlan, DayType, Level, Macro, MacroSlot, MealWindow, Session, WindowId } from "./types";

type Planned = Pick<Session, "type" | "time">;
type Rules = typeof FUEL_RULES;

const rank = (l?: Level) => (l ? LEVELS.indexOf(l) : -1);
const MACRO_ORDER: Macro[] = ["quick", "complex", "protein", "greens", "fat", "electrolytes"];

export const isRun = (s: Pick<Session, "type">) => ["long", "speed", "medium", "easy"].includes(s.type);

export function dayType(sessions: Planned[], rules: Rules = FUEL_RULES): DayType {
  const loads = sessions.map((s) => rules.load[s.type]);
  const run = loads.includes("run");
  const lift = loads.includes("lift");
  return run && lift ? "double" : run ? "run" : lift ? "lift" : "rest";
}

/** Pure: today's sessions + tomorrow's sessions in, meal windows out. */
export function computeDayNutrition(today: Planned[], tomorrow: Planned[], rules: Rules = FUEL_RULES): DayPlan {
  const type = dayType(today, rules);
  const windows = new Map<WindowId, MealWindow>();

  const win = (id: WindowId, label = WINDOW_LABELS[id], hint?: string) => {
    if (!windows.has(id)) windows.set(id, { id, label, hint, slots: [] });
    return windows.get(id)!;
  };
  /** Add a slot, or raise it if it exists. Never lowers. */
  const raise = (id: WindowId, macro: Macro, level?: Level, reason?: string) => {
    const w = win(id);
    const slot = w.slots.find((s) => s.macros.includes(macro));
    if (!slot) w.slots.push({ key: `${id}:${macro}`, macros: [macro], level, reason });
    else if (rank(level) > rank(slot.level)) Object.assign(slot, { level, reason });
    else if (reason && !slot.reason) slot.reason = reason;
  };

  // 1. Base for the day type
  for (const [id, slots] of Object.entries(rules.base[type]) as [WindowId, [Macro, Level][]][])
    for (const [macro, level] of slots) raise(id, macro, level);

  // 2. Day-of: pre-run window, then recovery in the next meal
  const loaded = today
    .map((s) => ({ ...s, load: rules.load[s.type] }))
    .filter((s) => s.load !== "none");

  const run = loaded.find((s) => s.load === "run");
  if (run) {
    win("preRun", WINDOW_LABELS.preRun, "60 min prior");
    raise("preRun", "quick", rules.preRun.quick);
  }
  for (const s of loaded) {
    const load = s.load as "run" | "lift";
    const next: WindowId = s.time === "AM" ? "breakfast" : "afternoon";
    if (next === "afternoon") win("afternoon", load === "run" ? "Post-run" : "Post-lift");
    raise(next, "protein", rules.recovery[load].protein, "Recovery");
    raise(next, "complex", rules.recovery[load].complex, "Recovery");
    if (load === "lift" && s.time === "PM") raise("lunch", "complex", rules.preLiftLunchCarb, "Before lift");
  }
  if (type === "double") {
    win("midday").slots.push(
      { key: "midday:carb", macros: ["quick", "complex"], level: rules.middayRefuel.carb },
      { key: "midday:protein", macros: ["protein"], level: rules.middayRefuel.protein },
      { key: "midday:electrolytes", macros: ["electrolytes"] },
    );
  }

  // 3. Day-prior: tonight's dinner answers to tomorrow
  for (const s of tomorrow) {
    const rule = rules.dayPrior[s.type];
    if (!rule) continue;
    const why = `${SESSION_NAMES[s.type]} tomorrow`;
    raise("dinner", "complex", rule.complex, why);
    if (rule.electrolytes) raise("dinner", "electrolytes", undefined, why);
  }

  // 4. Chronological order; an afternoon run's pre-run window sits after lunch
  const order: WindowId[] =
    run?.time === "PM"
      ? ["breakfast", "lunch", "midday", "preRun", "afternoon", "dinner"]
      : ["preRun", "breakfast", "lunch", "midday", "afternoon", "dinner"];
  const byMacro = (a: MacroSlot, b: MacroSlot) => MACRO_ORDER.indexOf(a.macros[0]) - MACRO_ORDER.indexOf(b.macros[0]);
  return {
    dayType: type,
    windows: order.filter((id) => windows.has(id)).map((id) => {
      const w = windows.get(id)!;
      return { ...w, slots: [...w.slots].sort(byMacro) };
    }),
  };
}

/** Every slot any day can have, in meal order. Used to build default days that work on all of them. */
export function allSlots(rules: Rules = FUEL_RULES): MealWindow[] {
  const day = (...x: [Session["type"], Session["time"]][]) => x.map(([type, time]) => ({ type, time }));
  const hard = day(["long", "AM"]);
  const plans = [day(["medium", "AM"], ["upper", "PM"]), day(["upper", "AM"], ["medium", "PM"]), [], day(["upper", "PM"]), day(["medium", "AM"])].map((d) => computeDayNutrition(d, hard, rules));
  const order: WindowId[] = ["preRun", "breakfast", "lunch", "midday", "afternoon", "dinner"];
  return order.map((id) => {
    const slots = new Map<string, MacroSlot>();
    for (const w of plans.flatMap((p) => p.windows)) if (w.id === id) for (const s of w.slots) if (!slots.has(s.key)) slots.set(s.key, { key: s.key, macros: s.macros });
    return { id, label: WINDOW_LABELS[id], slots: [...slots.values()].sort((a, b) => MACRO_ORDER.indexOf(a.macros[0]) - MACRO_ORDER.indexOf(b.macros[0])) };
  }).filter((w) => w.slots.length);
}

/** Non-blocking flags for `day`, given the following day. */
export function conflictsFor(day: Planned[], next: Planned[], rules: Rules = FUEL_RULES): string[] {
  return day.flatMap((a) =>
    next
      .filter((b) => rules.conflicts[a.type]?.includes(b.type))
      .map((b) => `${SESSION_NAMES[a.type]} the day before ${SESSION_NAMES[b.type]}`),
  );
}

export const carbRank = (w: MealWindow) =>
  Math.max(0, ...w.slots.filter((s) => s.macros.some((m) => m === "quick" || m === "complex")).map((s) => rank(s.level) + 1));
