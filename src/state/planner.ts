/** Pure state functions. No React, no storage. Everything here is unit-testable. */
import { addDays, dow, weekDays, weekOf } from "../domain/dates";
import { defaultCore, slug } from "../domain/defaults";
import { computeDayNutrition } from "../domain/engine";
import type { AppState, CoreData, DayPicks, Food, MacroSlot, Macro, Pick, Session, SessionType, TimeSlot, WeekData } from "../domain/types";

export const emptyWeek = (): WeekData => ({ sessions: null, picks: {}, taken: {}, grocery: [] });
export const initialState = (): AppState => ({ core: defaultCore(), weeks: {} });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- reads ---------- */
const fromTemplate = (core: CoreData, week: string): Session[] =>
  core.template.map((t, i) => {
    const { dow: d, type, time, ...targets } = t;
    return { ...core.targets[type], ...targets, id: `t${i}-${week}`, date: addDays(week, d), type, time };
  });

export const weekSessions = (s: AppState, week: string) => s.weeks[week]?.sessions ?? fromTemplate(s.core, week);
export const sessionsOn = (s: AppState, date: string) =>
  weekSessions(s, weekOf(date)).filter((x) => x.date === date).sort((a, b) => a.time.localeCompare(b.time));
export const planFor = (s: AppState, date: string) => computeDayNutrition(sessionsOn(s, date), sessionsOn(s, addDays(date, 1)));
export const picksOn = (s: AppState, date: string): DayPicks => s.weeks[weekOf(date)]?.picks[date] ?? {};

export interface GroceryLine { food: Food; count: number; checked: boolean }
/** Only slots that exist in the current plan count, so moved workouts never leave stale groceries. */
export function groceryFor(s: AppState, week: string): GroceryLine[] {
  const counts = new Map<string, number>();
  for (const d of weekDays(week)) {
    const picks = picksOn(s, d);
    for (const slot of planFor(s, d).windows.flatMap((w) => w.slots))
      for (const p of picks[slot.key] ?? []) counts.set(p.foodId, (counts.get(p.foodId) ?? 0) + 1);
  }
  const checked = new Set(s.weeks[week]?.grocery);
  return s.core.foods.filter((f) => counts.has(f.id)).map((food) => ({ food, count: counts.get(food.id)!, checked: checked.has(food.id) }));
}

/* ---------- writes ---------- */
const patchWeek = (s: AppState, week: string, f: (w: WeekData) => Partial<WeekData>): AppState => {
  const w = s.weeks[week] ?? emptyWeek();
  return { ...s, weeks: { ...s.weeks, [week]: { ...w, ...f(w) } } };
};
export const patchCore = (s: AppState, p: Partial<CoreData>): AppState => ({ ...s, core: { ...s.core, ...p } });
const setWeekSessions = (s: AppState, week: string, f: (x: Session[]) => Session[]) =>
  patchWeek(s, week, () => ({ sessions: f(weekSessions(s, week)) }));

export const updateSession = (s: AppState, x: Session) =>
  setWeekSessions(s, weekOf(x.date), (all) => all.map((y) => (y.id === x.id ? x : y)));
export const deleteSession = (s: AppState, x: Session) =>
  setWeekSessions(s, weekOf(x.date), (all) => all.filter((y) => y.id !== x.id));

const otherTime = (t: TimeSlot): TimeSlot => (t === "AM" ? "PM" : "AM");
const freeTime = (taken: Session[], want: TimeSlot) => (taken.some((x) => x.time === want) ? otherTime(want) : want);

export function addSession(s: AppState, date: string, type: SessionType, time?: TimeSlot): AppState {
  const there = sessionsOn(s, date);
  if (there.length >= 2) return s;
  const x: Session = { ...s.core.targets[type], id: uid(), date, type, time: time ?? freeTime(there, "AM") };
  return setWeekSessions(s, weekOf(date), (all) => [...all, x]);
}

/** Move to a day with room. No-op when the day is full. */
export function moveSession(s: AppState, x: Session, to: string): AppState {
  if (to === x.date) return s;
  const there = sessionsOn(s, to);
  if (there.length >= 2) return s;
  const moved = { ...x, date: to, time: freeTime(there, x.time) };
  return setWeekSessions(deleteSession(s, x), weekOf(to), (all) => [...all, moved]);
}

/** Trade days (and AM/PM) between two sessions. */
export function swapSessions(s: AppState, a: Session, b: Session): AppState {
  const next = deleteSession(deleteSession(s, a), b);
  const a2 = { ...a, date: b.date, time: b.time };
  const b2 = { ...b, date: a.date, time: a.time };
  return setWeekSessions(setWeekSessions(next, weekOf(a2.date), (l) => [...l, a2]), weekOf(b2.date), (l) => [...l, b2]);
}

/** Days whose fueling can change when a workout leaves `from` and lands on `to`. */
export const affectedDays = (from: string, to: string) =>
  [...new Set([addDays(from, -1), from, addDays(to, -1), to])].sort();

export const saveWeekAsTemplate = (s: AppState, week: string) =>
  patchCore(s, {
    template: weekSessions(s, week).map(({ id: _i, log: _l, date, ...t }) => ({ ...t, dow: dow(date) })),
  });

/* picks */
export const setSlot = (s: AppState, date: string, key: string, picks: Pick[]) =>
  patchWeek(s, weekOf(date), (w) => ({ picks: { ...w.picks, [date]: { ...w.picks[date], [key]: picks } } }));

type Chooser = (slot: MacroSlot, index: number) => string[];
/** Fill only the empty slots; never overwrites a pick. */
function fillDay(s: AppState, date: string, choose: Chooser): AppState {
  const day = { ...picksOn(s, date) };
  const live = new Set(s.core.foods.filter((f) => !f.archived).map((f) => f.id));
  let changed = false;
  planFor(s, date).windows.flatMap((w) => w.slots).forEach((slot, i) => {
    if (day[slot.key]?.length) return;
    const ids = choose(slot, i).filter((id) => live.has(id));
    if (ids.length) { day[slot.key] = ids.map((foodId) => ({ foodId })); changed = true; }
  });
  return changed ? patchWeek(s, weekOf(date), (w) => ({ picks: { ...w.picks, [date]: day } })) : s;
}
const macroOf = (s: AppState) => {
  const m = new Map(s.core.foods.map((f) => [f.id, f.macro]));
  return (id: string) => m.get(id);
};
const byMacro = (s: AppState, ids: string[], macros: Macro[]) => {
  const of = macroOf(s);
  return ids.filter((id) => macros.includes(of(id)!));
};

/** Same weekday first; if that slot didn't exist then, whatever you ate in that category last week. */
export function repeatLastWeek(s: AppState, dates: string[]): AppState {
  return dates.reduce((st, date) => {
    const prior = addDays(date, -7);
    const same = picksOn(s, prior);
    const pool = weekDays(weekOf(prior)).flatMap((d) => Object.values(picksOn(s, d)).flat().map((p) => p.foodId));
    return fillDay(st, date, (slot, i) => {
      const exact = same[slot.key]?.map((p) => p.foodId);
      if (exact?.length) return exact;
      const alt = [...new Set(byMacro(s, pool, slot.macros))];
      return alt.length ? [alt[(i + dow(date)) % alt.length]] : [];
    });
  }, s);
}

/** Starred foods, rotated so days don't repeat when more than one is starred. */
export function fillFavorites(s: AppState, dates: string[]): AppState {
  const favs = s.core.foods.filter((f) => f.fav && !f.archived);
  return dates.reduce((st, date) => fillDay(st, date, (slot, i) => {
    const opts = favs.filter((f) => slot.macros.includes(f.macro));
    return opts.length ? [opts[(i + dow(date)) % opts.length].id] : [];
  }), s);
}

export function saveCombo(s: AppState, date: string, name: string): AppState {
  const day = picksOn(s, date);
  const keys = new Set(planFor(s, date).windows.flatMap((w) => w.slots.map((x) => x.key)));
  const foods = Object.fromEntries(Object.entries(day).filter(([k, v]) => keys.has(k) && v.length).map(([k, v]) => [k, v.map((p) => p.foodId)]));
  return patchCore(s, { combos: [...s.core.combos, { id: uid(), name, foods }] });
}
export function applyCombo(s: AppState, comboId: string, dates: string[]): AppState {
  const c = s.core.combos.find((x) => x.id === comboId);
  if (!c) return s;
  const pool = Object.values(c.foods).flat();
  return dates.reduce((st, d) => fillDay(st, d, (slot) => c.foods[slot.key] ?? byMacro(s, pool, slot.macros).slice(0, 1)), s);
}
export const clearDay = (s: AppState, date: string) =>
  patchWeek(s, weekOf(date), (w) => ({ picks: { ...w.picks, [date]: {} } }));

const toggle = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
export const toggleGrocery = (s: AppState, week: string, id: string) => patchWeek(s, week, (w) => ({ grocery: toggle(w.grocery, id) }));
export const toggleDose = (s: AppState, date: string, key: string) =>
  patchWeek(s, weekOf(date), (w) => ({ taken: { ...w.taken, [date]: toggle(w.taken[date] ?? [], key) } }));

/* food bank */
export function addFood(s: AppState, name: string, macro: Macro): AppState {
  const old = s.core.foods.find((f) => f.macro === macro && f.name.toLowerCase() === name.toLowerCase());
  if (old) return patchCore(s, { foods: s.core.foods.map((f) => (f === old ? { ...f, archived: false } : f)) });
  return patchCore(s, { foods: [...s.core.foods, { id: `${slug(name)}-${uid()}`, name, macro }] });
}
export const patchFood = (s: AppState, id: string, p: Partial<Food>) =>
  patchCore(s, { foods: s.core.foods.map((f) => (f.id === id ? { ...f, ...p } : f)) });

/* backup */
export const exportJson = (s: AppState) => JSON.stringify({ app: "hybrid-planner", version: 1, exportedAt: new Date().toISOString(), state: s }, null, 2);
export function parseBackup(text: string): AppState {
  let raw: any;
  try { raw = JSON.parse(text); } catch { throw new Error("That file isn't valid JSON."); }
  const st = raw?.app === "hybrid-planner" ? raw.state : null;
  if (!st || !Array.isArray(st.core?.foods) || !Array.isArray(st.core?.template) || !st.core.targets || typeof st.weeks !== "object" || !st.weeks)
    throw new Error("That file isn't a backup from this app.");
  const weeks = Object.fromEntries(Object.entries(st.weeks as Record<string, WeekData>)
    .filter(([k, w]) => /^\d{4}-\d\d-\d\d$/.test(k) && w && typeof w === "object")
    .map(([k, w]) => [k, { ...emptyWeek(), ...w }]));
  return { core: { ...defaultCore(), ...st.core }, weeks };
}
