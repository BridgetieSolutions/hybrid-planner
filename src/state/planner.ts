/** Pure state functions. No React, no storage. Everything here is unit-testable. */
import { addDays, dow, weekDays, weekOf } from "../domain/dates";
import { defaultCore, slug } from "../domain/defaults";
import { computeDayNutrition } from "../domain/engine";
import { findExercise } from "../domain/exercises";
import { factsFor } from "../domain/nutrition";
import { sectionOrder, shoppingList, type Eaten, type Section, type ShopItem } from "../domain/shopping";
import { dayTargets, inUnit, suggestPortions } from "../domain/portions";
import type { SharedWorkout } from "../domain/share";
import { easyHr, mediumHr } from "../domain/body";
import { RELATED, RELATED_CUT, canMax, e1rm, type KnownMax, type PastLift } from "../domain/loads";
import { buildProgram, libraryDays, locate, prescribe, programSessions, starterItems } from "../domain/program";
import { isRun } from "../domain/engine";
import type { Amount, AppState, Combo, CoreData, DayPicks, Exercise, Feel, Food, LiftItem, LiftType, MaxEntry, MacroSlot, Macro, Pick, Profile, Session, SessionType, TimeSlot, WeekData, WindowId } from "../domain/types";

export const emptyWeek = (): WeekData => ({ sessions: null, picks: {}, taken: {}, grocery: [] });
export const initialState = (): AppState => ({ core: defaultCore(), weeks: {} });
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- reads ---------- */
const fromTemplate = (core: CoreData, week: string): Session[] =>
  core.template.map((t, i) => {
    const { dow: d, type, time, ...targets } = t;
    return { ...core.targets[type], ...targets, id: `t${i}-${week}`, date: addDays(week, d), type, time };
  });

const cache = new WeakMap<AppState, Map<string, Session[]>>();
export function weekSessions(s: AppState, week: string): Session[] {
  const own = s.weeks[week]?.sessions;
  if (own) return own;
  let m = cache.get(s);
  if (!m) cache.set(s, (m = new Map()));
  let out = m.get(week);
  if (!out) {
    const { program, profile } = s.core;
    out = (program && profile && programSessions(program, profile, week, (b, slot) => feelBefore(s, week, b, slot))) || fromTemplate(s.core, week);
    m.set(week, out);
  }
  return out;
}
/** Answers to "how was it?" for the same lift day, earlier in the same block. */
function feelBefore(s: AppState, week: string, block: number, slot: number): Feel[] {
  const g = s.core.program!;
  return Object.keys(s.weeks).filter((w) => w >= g.start && w < week && locate(g, w)?.block === block)
    .flatMap((w) => (s.weeks[w].sessions ?? []).filter((x) => x.slot === slot && x.block === block && x.log?.feel).map((x) => x.log!.feel!));
}
export const sessionsOn = (s: AppState, date: string) =>
  weekSessions(s, weekOf(date)).filter((x) => x.date === date).sort((a, b) => a.time.localeCompare(b.time));
export const planFor = (s: AppState, date: string) => computeDayNutrition(sessionsOn(s, date), sessionsOn(s, addDays(date, 1)));
/** Only what was chosen on this day. An empty list means "cleared on purpose". */
const ownPicks = (s: AppState, date: string): DayPicks => s.weeks[weekOf(date)]?.picks[date] ?? {};
/** The day's picks, with everyday meals showing wherever the day hasn't been changed. */
export function picksOn(s: AppState, date: string): DayPicks {
  const own = ownPicks(s, date);
  const meals = Object.values(s.core.usual).filter((u) => u.since <= date);
  if (!meals.length) return own;
  const live = new Set(s.core.foods.filter((f) => !f.archived).map((f) => f.id));
  const out: DayPicks = {};
  for (const u of meals) for (const [k, ids] of Object.entries(u.foods)) { const ok = ids.filter((id) => live.has(id)); if (ok.length) out[k] = ok.map((foodId) => ({ foodId })); }
  return { ...out, ...own };
}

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

/** What to buy for the week. Uses recorded amounts, then suggested portions, then a typical serving. */
export function shoppingFor(s: AppState, week: string): (ShopItem & { checked: boolean })[] {
  const foods = new Map(s.core.foods.map((f) => [f.id, f]));
  const eaten: Eaten[] = weekDays(week).flatMap((d) => {
    const picks = picksOn(s, d);
    const sug = Object.keys(picks).length ? portionsFor(s, d)?.amounts : undefined;
    return planFor(s, d).windows.flatMap((w) => w.slots).flatMap((slot) => (picks[slot.key] ?? []).flatMap((p) => { const food = foods.get(p.foodId); return food ? [{ food, recorded: p.amount, suggested: sug?.[slot.key]?.[p.foodId] }] : []; }));
  });
  const checked = new Set(s.weeks[week]?.grocery);
  return shoppingList(eaten, s.core.aisles).map((i) => ({ ...i, checked: checked.has(i.key) }));
}
export function moveSection(s: AppState, idx: number, by: number): AppState {
  const order = sectionOrder(s.core.aisles), to = idx + by;
  if (to < 0 || to >= order.length) return s;
  [order[idx], order[to]] = [order[to], order[idx]];
  return patchCore(s, { aisles: { ...s.core.aisles, order } });
}
export const setSection = (s: AppState, key: string, section: Section) => patchCore(s, { aisles: { ...s.core.aisles, items: { ...s.core.aisles.items, [key]: section } } });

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
  const x: Session = { ...s.core.targets[type], id: uid(), date, type, time: time ?? freeTime(there, "AM"), ...(isRun({ type }) ? {} : { items: starterItems(type as LiftType, s.core.profile) }) };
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
    template: weekSessions(s, week).map(({ id: _i, log: _l, items: _x, title: _t, slot: _s, block: _b, date, ...t }) => ({ ...t, dow: dow(date) })),
  });

/* program */
const logged = (x: Session) => !!(x.log && Object.values(x.log).some((v) => v !== undefined && v !== false)) || !!x.items?.some((i) => i.log?.some((l) => l.done));

export const anyLogged = (s: AppState) => Object.values(s.weeks).some((w) => w.sessions?.some(logged));

/** Which workout a shared one would most naturally replace: same kind first, never one that's already logged. */
export const replaceable = (s: AppState, date: string) => sessionsOn(s, date).filter((x) => !logged(x));
export function suggestReplace(s: AppState, date: string, type: SessionType): string | null {
  const free = replaceable(s, date);
  return (free.find((x) => isRun(x) === isRun({ type })) ?? free[0])?.id ?? null;
}
/** Best current one-rep max: what was entered, or better from recent logged sets. Falls back to a related lift. */
export const MAX_FRESH_DAYS = 56;
function ownMax(s: AppState, ex: string, before: string): KnownMax | undefined {
  const entered = s.core.maxes[ex];
  const logs = history(s, ex, before).flatMap((p) => {
    const top = Math.max(0, ...(p.item.log ?? []).filter((l) => l.done && l.w && l.r && l.r <= 12).map((l) => e1rm(l.w!, l.r!, p.item.left ?? 0)));
    return top > 0 ? [{ w: top, date: p.date, source: "logged" as const }] : [];
  });
  const newest = [entered?.date, logs[0]?.date].filter((d): d is string => !!d).sort().at(-1);
  if (!newest) return undefined;
  const since = addDays(newest, -MAX_FRESH_DAYS);
  // A max entered after a log replaces it, so a corrected number sticks.
  const pool: KnownMax[] = [...(entered && entered.date >= since ? [{ w: entered.w, date: entered.date, source: "entered" as const }] : []), ...logs.filter((l) => l.date >= since && (!entered || l.date > entered.date))];
  return pool.sort((a, b) => b.w - a.w)[0];
}
export function currentMax(s: AppState, exId: string, before: string): KnownMax | undefined {
  if (!canMax(exerciseOf(s, exId))) return undefined;
  const own = ownMax(s, exId, before);
  if (own) return own;
  for (const [ref, share] of RELATED[exId] ?? []) { const r = ownMax(s, ref, before); if (r) return { w: r.w * share * RELATED_CUT, date: r.date, source: "related", from: exerciseOf(s, ref).name }; }
  return undefined;
}
export const setMax = (s: AppState, exId: string, m: MaxEntry | null): AppState => {
  const { [exId]: _old, ...rest } = s.core.maxes;
  return patchCore(s, { maxes: m ? { ...rest, [exId]: m } : rest });
};

/* ---------- carrying a lift to another day ---------- */
const doneSets = (i: LiftItem) => (i.log ?? []).filter((l) => l.done).length;
export const setsLeft = (i: LiftItem) => Math.max(0, i.sets - doneSets(i));
/** Exercises not finished. Warm-ups don't count: few people check them off. */
export const unfinished = (x: Session) => (x.items ?? []).filter((i) => i.block !== "prep" && setsLeft(i) > 0);
export const partlyDone = (x: Session) => (x.items ?? []).some((i) => i.block !== "prep" && doneSets(i) > 0) && unfinished(x).length > 0;
/** What's unfinished and not already brought over to another day. */
export function stillOpen(s: AppState, x: Session): LiftItem[] {
  const gone = new Set(Object.values(s.weeks).flatMap((w) => w.sessions ?? []).flatMap((y) => y.items ?? []).filter((i) => i.from?.s === x.id).map((i) => i.from!.i));
  return unfinished(x).filter((i) => !gone.has(i.id));
}
const runCarried = (s: AppState, x: Session) => Object.values(s.weeks).some((w) => w.sessions?.some((y) => y.from === x.id));
/** Weeks before the plan began show a sample schedule. Only count those workouts if they were really logged. */
const real = (s: AppState, x: Session) => logged(x) || (!!s.core.program && x.date >= s.core.program.start);
export interface LiftChoice { s: Session; from: "week" | "plan" | "earlier" | "library" }
/**
 * The user's own lifts, by the names they see on their calendar, to put on `date`:
 * everything else that week, plan lifts that were swapped out or deleted, then anything older that's unfinished or not repeated since.
 */
export function liftChoices(s: AppState, date: string, today: string): LiftChoice[] {
  const isLift = (x: Session) => !isRun(x) && x.type !== "mobility" && !!x.items?.length;
  const week = weekOf(date), from = addDays(today, -13);
  const now = weekSessions(s, week).filter(isLift);
  const seen = new Set(now.map((x) => x.title));
  const fresh = (x: Session) => !!x.title && !seen.has(x.title) && !!seen.add(x.title);
  const byDate = (a: Session, b: Session) => a.date.localeCompare(b.date);
  const { [week]: _w, ...rest } = s.weeks;
  const plan = s.core.program ? weekSessions({ ...s, weeks: rest }, week).filter(isLift).sort(byDate).filter(fresh) : [];
  const older = [7, 14].map((n) => addDays(today, -n)).concat(today).map(weekOf).filter((w, k, all) => w !== week && all.indexOf(w) === k)
    .flatMap((w) => weekSessions(s, w)).filter((x) => isLift(x) && real(s, x) && x.date >= from && x.date <= today).sort((a, b) => byDate(b, a)).filter((x) => { const f = fresh(x); return f || partlyDone(x); });
  return [...now.filter((x) => x.date !== date).sort(byDate).map((x) => ({ s: x, from: "week" as const })), ...plan.map((x) => ({ s: x, from: "plan" as const })), ...older.map((x) => ({ s: x, from: "earlier" as const }))];
}
/** Miles still to run: all of them if nothing was logged. Small gaps don't count. */
export const milesLeft = (x: Session) => {
  if (!isRun(x)) return 0;
  const did = x.log?.miles;
  if (did === undefined) return x.log?.done ? 0 : x.miles ?? 0;
  const left = Math.round(((x.miles ?? 0) - did) * 10) / 10;
  return left >= 0.5 ? left : 0;
};
export interface PickUp { s: Session; kind: "lift" | "run"; unfinished: boolean }
/** What to offer first on `date`: the latest unfinished lift or run from the week before it, or failing that the last lift done. */
export function pickUp(s: AppState, date: string, today: string): PickUp | null {
  const from = addDays(date, -7), room = sessionsOn(s, date).length < 2;
  const back = [weekOf(from), weekOf(date)].filter((w, k, all) => all.indexOf(w) === k).flatMap((w) => weekSessions(s, w))
    .filter((x) => x.date >= from && x.date < date && x.date <= today && x.type !== "mobility" && real(s, x))
    .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const canLift = room || !!openLift(s, date);
  const open = back.find((x) => (isRun(x) ? room && !runCarried(s, x) && (milesLeft(x) > 0 || (!logged(x) && x.miles === undefined)) : canLift && (partlyDone(x) || !x.log?.done) && stillOpen(s, x).length > 0));
  if (open) return { s: open, kind: isRun(open) ? "run" : "lift", unfinished: true };
  const last = canLift && back.find((x) => !isRun(x) && x.items?.length);
  return last ? { s: last, kind: "lift", unfinished: false } : null;
}
/** A run nobody started moves to the new day. A run cut short stays as it is, and the miles left become a second run. */
export function carryRun(s: AppState, x: Session, date: string): AppState {
  if (!logged(x)) return moveSession(s, x, date);
  const there = sessionsOn(s, date), left = milesLeft(x);
  if (!left || there.length >= 2 || date === x.date) return s;
  const { log: _l, slot: _s, id: _i, ...rest } = x;
  return setWeekSessions(s, weekOf(date), (all) => [...all, { ...rest, id: uid(), date, miles: left, time: freeTime(there, x.time), from: x.id }]);
}
/** Named workouts from every kind of plan that aren't already in the user's own lists. */
export function libraryChoices(s: AppState, date: string, today: string): LiftChoice[] {
  const p = s.core.profile;
  if (!p) return [];
  const g = s.core.program, at = g && locate(g, weekOf(date)), b = at ? g!.blocks[at.block] : undefined;
  const have = new Set([...liftChoices(s, date, today).map((c) => c.s.title), ...sessionsOn(s, date).map((x) => x.title)]);
  return libraryDays(p, b?.kind ?? "build", at?.block ?? 0).filter((d) => !have.has(d.name))
    .map((d) => ({ from: "library" as const, s: { id: `lib-${d.name}`, date, type: d.type, time: "AM" as const, title: d.name, ...(at ? { block: at.block } : {}), items: d.items.map((i) => (["main", "secondary", "accessory"].includes(i.block) ? { ...i, left: 2 } : i)) } }));
}
/** A lift on this day that more exercises can join. */
export const openLift = (s: AppState, date: string) => sessionsOn(s, date).find((x) => !isRun(x) && x.type !== "mobility" && x.items && !x.log?.done);
/**
 * Copies chosen exercises from `src` to another day: as their own workout, or added to a lift already there (`intoId`).
 * Half-finished exercises bring only the sets that are left. `src` is a record of what was planned and done, so it is never edited.
 * The one exception is `move`: a whole workout nobody has started can be taken off its old day.
 */
export function carryOver(s: AppState, src: Session, ids: string[], date: string, intoId?: string, move = false): AppState {
  const picked = (src.items ?? []).filter((i) => ids.includes(i.id));
  const there = sessionsOn(s, date), into = there.find((x) => x.id === intoId && x.items);
  if (!picked.length || there.some((x) => x.id === src.id) || (intoId ? !into : there.length >= 2)) return s;
  const real = sessionsOn(s, src.date).some((x) => x.id === src.id); // a library or off-calendar workout has no day to point back to
  const items: LiftItem[] = picked.map((i) => { const { log: _l, from: _f, ...rest } = i; return { ...rest, id: uid(), sets: setsLeft(i) || i.sets, ...(real && setsLeft(i) ? { from: { s: src.id, i: i.id, date: src.date } } : {}) }; });
  const whole = (src.items ?? []).every((i) => i.block === "prep" || ids.includes(i.id)) && picked.every((i) => !doneSets(i) || !setsLeft(i));
  const moved = move && whole && !logged(src);
  if (moved) for (const i of items) delete i.from;
  const next = moved ? deleteSession(s, src) : s;
  if (into) return updateSession(next, { ...into, items: [...into.items!, ...items] });
  const { title, notes, block } = src;
  const x: Session = { id: uid(), date, type: src.type, time: freeTime(there, src.time), title: title && !whole && !title.endsWith(", the rest") ? `${title}, the rest` : title, notes, block, ...(moved && src.slot !== undefined ? { slot: src.slot } : {}), items };
  return setWeekSessions(next, weekOf(date), (all) => [...all, x]);
}

/* ---------- putting a workout back together ---------- */
type Plain = Omit<LiftItem, "id" | "log">;
/** `x` with everything in `full` that it lacks: missing exercises and missing sets. Logged sets and extra exercises stay. Null if nothing is missing. */
export function refill(x: Session, full: Plain[]): Session | null {
  const rest = [...(x.items ?? [])];
  let changed = false;
  const items = full.map((f): LiftItem => {
    const k = rest.findIndex((i) => i.ex === f.ex && i.block === f.block);
    if (k < 0) { changed = true; return { ...f, id: uid() }; }
    const [have] = rest.splice(k, 1);
    if (have.sets >= f.sets) return have;
    changed = true;
    return { ...have, sets: f.sets };
  });
  return changed ? { ...x, items: [...items, ...rest] } : null;
}
/** A workout already accepted from this link that has since lost exercises or sets, refilled. */
export function refillShared(s: AppState, w: SharedWorkout): Session | null {
  if (!w.items.length) return null;
  const same = weekSessions(s, weekOf(w.date)).filter((x) => x.title === w.title && x.type === w.type && x.shared);
  const x = same.find((y) => y.date === w.date) ?? same[0];
  return x ? refill(x, w.items) : null;
}
/** The one shared workout known to have been cut down by the Dec 29, 2026 bug. Safe to delete after Jan 3, 2027. */
const CUT: { title: string; date: string; until: string; items: Plain[] } = {
  title: "Full Body A", date: "2026-12-29", until: "2027-01-03",
  items: [
    { ex: "back-squat", block: "main", sets: 3, lo: 6, hi: 10, rest: 150 }, { ex: "barbell-bench-press", block: "secondary", sets: 3, lo: 8, hi: 12, rest: 120 }, { ex: "chest-supported-row", block: "secondary", sets: 3, lo: 8, hi: 12, rest: 120 },
    { ex: "staggered-stance-romanian-deadlift", block: "accessory", sets: 2, lo: 10, hi: 20, rest: 60 }, { ex: "cable-lateral-raise", block: "accessory", sets: 2, lo: 10, hi: 20, rest: 60 }, { ex: "plank", block: "core", sets: 3, lo: 30, hi: 45, rest: 60 },
  ],
};
/** Puts back what the bug removed. Only adds, only to a logged copy of that workout whose exercises all belong to it. */
export function repairCut(s: AppState, today: string): AppState {
  if (today > CUT.until) return s;
  const week = weekOf(CUT.date), ids = new Set(CUT.items.map((i) => i.ex));
  const x = s.weeks[week]?.sessions?.find((y) => y.date === CUT.date && y.title === CUT.title && y.shared && logged(y));
  const work = (x?.items ?? []).filter((i) => i.block !== "prep");
  if (!x || !work.length || !work.every((i) => ids.has(i.ex))) return s;
  // Match by exercise alone, so a different block label can't cause a duplicate.
  const add = CUT.items.filter((f) => !work.some((i) => i.ex === f.ex)), short = (i: LiftItem) => CUT.items.find((f) => f.ex === i.ex && i.sets < f.sets);
  if (!add.length && !work.some(short)) return s;
  const made = add.map((f) => ({ ...f, ...(work[0].left !== undefined ? { left: work[0].left } : {}), id: uid() }));
  const items = [...(x.items ?? []).map((i) => (i.block !== "prep" && short(i) ? { ...i, sets: short(i)!.sets } : i)), ...made];
  // Leftovers already sitting in their own workout count as brought over, so they aren't offered again.
  return setWeekSessions(s, week, (all) => all.map((y) => (y.id === x.id ? { ...x, items } : y.title === `${CUT.title}, the rest` && y.date > CUT.date ? { ...y, items: y.items?.map((i) => { const o = items.find((k) => k.ex === i.ex); return o && !i.from ? { ...i, from: { s: x.id, i: o.id, date: x.date } } : i; }) } : y)));
}
/** Dec 29 to 30, 2026: finishing a lift another day wrongly cut the original down. This finds those plan lifts so they can be refilled. */
export function refillPlan(s: AppState, x: Session): Session | null {
  if (x.slot === undefined || x.date < "2026-12-28" || x.date > "2026-12-30" || !logged(x)) return null;
  const { [weekOf(x.date)]: _w, ...rest } = s.weeks;
  const full = weekSessions({ ...s, weeks: rest }, weekOf(x.date)).find((y) => y.slot === x.slot && y.block === x.block && y.title === x.title);
  return full?.items ? refill(x, full.items) : null;
}

/** Take a shared workout. Sets and reps are the sender's; heart rate and suggested weights are the taker's own. */
export function acceptShared(s: AppState, w: SharedWorkout, date: string, replaceId: string | null): AppState {
  const there = sessionsOn(s, date), old = there.find((x) => x.id === replaceId);
  if ((replaceId && (!old || logged(old))) || there.length - (old ? 1 : 0) >= 2) return s;
  let next = old ? deleteSession(s, old) : s;
  const custom = w.custom.filter((e) => !next.core.exercises.some((x) => x.id === e.id));
  if (custom.length) next = patchCore(next, { exercises: [...next.core.exercises, ...custom] });
  const age = s.core.profile?.age;
  const hr = age && w.type === "medium" ? mediumHr(age) : age && w.type === "easy" ? easyHr(age) : w.hr;
  const x: Session = { id: uid(), date, type: w.type, title: w.title, time: freeTime(there.filter((y) => y !== old), w.time), shared: true,
    ...(isRun(w) ? { miles: w.miles, pace: w.pace, hr } : { items: w.items.map((i, n) => ({ ...i, id: `s${n}` })) }), notes: w.notes };
  return setWeekSessions(next, weekOf(date), (all) => [...all, x]);
}

/** Start a program. Food, supplements and anything already logged stay; unlogged workouts from the start date on are replaced. */
export function startProgram(s: AppState, profile: Profile, start: string, today: string): AppState {
  const program = buildProgram(profile, start);
  const body = [...s.core.body.filter((b) => b.date !== today), { date: today, weightLb: profile.weightLb, bodyFat: profile.bodyFat }].sort((a, b) => a.date.localeCompare(b.date));
  let next = patchCore(s, { profile, program, body, setupDone: true });
  for (const [w, data] of Object.entries(s.weeks)) {
    if (!data.sessions) continue;
    if (w < program.start) continue;
    const kept = data.sessions.filter(logged).map(({ slot: _s, block: _b, ...x }) => x as Session);
    next = { ...next, weeks: { ...next.weeks, [w]: { ...data, sessions: null } } };
    if (kept.length) {
      const fresh = weekSessions(next, w).filter((x) => !kept.some((k) => k.date === x.date && (k.time === x.time || isRun(k) === isRun(x))));
      next = setWeekSessions(next, w, () => [...kept, ...fresh]);
    }
  }
  return next;
}
/** Keep this week's days for the rest of the program. Earlier weeks are frozen as they were. */
export function keepDays(s: AppState, week: string): AppState {
  const g = s.core.program!;
  let next = s;
  for (let w = g.start; w <= week; w = addDays(w, 7)) if (!s.weeks[w]?.sessions) next = setWeekSessions(next, w, (x) => x);
  const layout = g.layout.map((l, i) => { const x = weekSessions(s, week).find((y) => y.slot === i); return x ? { ...l, dow: dow(x.date), time: x.time } : l; });
  return patchCore(next, { program: { ...g, layout } });
}

export const setItems = (s: AppState, x: Session, f: (items: LiftItem[]) => LiftItem[]): AppState => {
  const cur = weekSessions(s, weekOf(x.date)).find((y) => y.id === x.id) ?? x;
  return updateSession(s, { ...cur, items: f(cur.items ?? []) });
};
const kindOf = (s: AppState, x: Session) => s.core.program?.blocks[x.block ?? -1]?.kind ?? "build";

export function addExercise(s: AppState, x: Session, ex: Exercise, block: LiftItem["block"]): AppState {
  const it: LiftItem = { ...prescribe(ex, block, kindOf(s, x)), id: uid(), ...(["main", "secondary", "accessory"].includes(block) ? { left: 2 } : {}) };
  const order = ["prep", "power", "main", "secondary", "accessory", "core", "cond"];
  return setItems(s, x, (all) => [...all, it].map((i, n) => [i, n] as const).sort((a, b) => order.indexOf(a[0].block) - order.indexOf(b[0].block) || a[1] - b[1]).map(([i]) => i));
}
/** Swap here, or here and for the rest of the block. Set count and effort carry over; reps refit the new lift. */
export function swapExercise(s: AppState, x: Session, itemId: string, ex: Exercise, rest: boolean): AppState {
  const old = weekSessions(s, weekOf(x.date)).find((y) => y.id === x.id)?.items?.find((i) => i.id === itemId);
  if (!old) return s;
  const refit = (i: LiftItem): LiftItem => ({ ...i, ...prescribe(ex, i.block, kindOf(s, x), i.sets), log: undefined });
  let next = setItems(s, x, (all) => all.map((i) => (i.id === itemId ? refit(i) : i)));
  const g = s.core.program;
  if (!rest || !g || x.slot === undefined || x.block === undefined) return next;
  const l = g.layout[x.slot];
  if (l?.kind !== "lift") return next;
  next = patchCore(next, { program: { ...g, blocks: g.blocks.map((b, bi) => (bi !== x.block ? b : { ...b, days: b.days.map((d, di) => (di !== l.day ? d : { ...d, items: d.items.map((i) => (i.id === itemId && i.ex === old.ex ? refit(i) : i)) })) })) } });
  for (const [w, data] of Object.entries(next.weeks)) {
    if (!data.sessions || w <= weekOf(x.date)) continue;
    if (data.sessions.some((y) => y.slot === x.slot && y.block === x.block && !logged(y)))
      next = setWeekSessions(next, w, (all) => all.map((y) => (y.slot === x.slot && y.block === x.block && !logged(y) ? { ...y, items: y.items?.map((i) => (i.id === itemId && i.ex === old.ex ? refit(i) : i)) } : y)));
  }
  return next;
}
/** Newest first. */
export function history(s: AppState, ex: string, before: string): PastLift[] {
  return Object.values(s.weeks).flatMap((w) => w.sessions ?? []).filter((x) => x.date < before)
    .flatMap((x) => (x.items ?? []).filter((i) => i.ex === ex && i.log?.some((l) => l.done)).map((item) => ({ date: x.date, block: x.block, item })))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export const exerciseOf = (s: AppState, id: string) => findExercise(id, s.core.exercises);
export const isEasyWeek = (s: AppState, date: string) => {
  const g = s.core.program; const at = g && locate(g, weekOf(date));
  return !!(g && at && !at.finished && g.blocks[at.block].deload && at.week === g.blocks[at.block].weeks - 1);
};

/* picks */
export const setSlot = (s: AppState, date: string, key: string, picks: Pick[]) =>
  patchWeek(s, weekOf(date), (w) => ({ picks: { ...w.picks, [date]: { ...w.picks[date], [key]: picks } } }));

/** Record how much of one food was eaten. No amount clears it. The unit is remembered for that food. */
export function setAmount(s: AppState, date: string, key: string, foodId: string, amount?: Amount): AppState {
  const next = setSlot(s, date, key, (picksOn(s, date)[key] ?? []).map((p) => {
    if (p.foodId !== foodId) return p;
    const { amount: _a, ...rest } = p;
    return amount ? { ...rest, amount } : rest;
  }));
  return amount ? patchFood(next, foodId, { unit: amount.unit }) : next;
}

/** Suggested portions for a day, or null before setup is done. */
export function portionsFor(s: AppState, date: string) {
  const p = s.core.profile;
  if (!p) return null;
  const targets = dayTargets(p, sessionsOn(s, date), sessionsOn(s, addDays(date, 1)), s.core.portionSize);
  return { targets, ...suggestPortions(planFor(s, date), picksOn(s, date), s.core.foods, targets) };
}

/** Record the suggested amount for every picked food that doesn't have one yet. */
export function useSuggested(s: AppState, date: string): AppState {
  const sug = portionsFor(s, date);
  if (!sug) return s;
  const picks = picksOn(s, date);
  return Object.entries(sug.amounts).reduce((st, [key, foods]) => {
    const list = picks[key] ?? [];
    if (!list.some((p) => !p.amount && foods[p.foodId])) return st;
    return setSlot(st, date, key, list.map((p) => (p.amount || !foods[p.foodId] ? p : { ...p, amount: preferred(s, p.foodId, foods[p.foodId]) })));
  }, s);
}
/** In the unit this person last used for the food, when it converts. */
export function preferred(s: AppState, foodId: string, a: Amount): Amount {
  const food = s.core.foods.find((f) => f.id === foodId), facts = food && factsFor(food);
  return (food?.unit && facts && inUnit(a, food.unit, facts)) || a;
}

type Chooser = (slot: MacroSlot, index: number) => string[];
/** Fill only the empty slots; never overwrites a pick. */
function fillDay(s: AppState, date: string, choose: Chooser, overUsual = false): AppState {
  const day = { ...(overUsual ? ownPicks(s, date) : picksOn(s, date)) };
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

/** A day's current picks, as the foods of a default day. */
export function dayFoods(s: AppState, date: string): Record<string, string[]> {
  const day = picksOn(s, date);
  const keys = new Set(planFor(s, date).windows.flatMap((w) => w.slots.map((x) => x.key)));
  return Object.fromEntries(Object.entries(day).filter(([k, v]) => keys.has(k) && v.length).map(([k, v]) => [k, v.map((p) => p.foodId)]));
}
/** Save this day's food as a default day. Updating one keeps its meals that this day doesn't have, like a pre-run snack on a rest day. */
export function saveDay(s: AppState, date: string, name: string, id?: string): AppState {
  const foods = dayFoods(s, date), old = s.core.combos.find((c) => c.id === id);
  if (!Object.keys(foods).length || !name.trim()) return s;
  return putCombo(s, { id: old?.id ?? uid(), name: name.trim(), foods: { ...old?.foods, ...foods } });
}
/** Create or update a default day. */
export const putCombo = (s: AppState, c: Combo): AppState => {
  const foods = Object.fromEntries(Object.entries(c.foods).filter(([, v]) => v.length));
  const next = { ...c, foods };
  return patchCore(s, { combos: s.core.combos.some((x) => x.id === c.id) ? s.core.combos.map((x) => (x.id === c.id ? next : x)) : [...s.core.combos, next] });
};
/** Same meal and food type first; otherwise the default day's food of that type, nearest meal first. "Replace" keeps anything already eaten. */
export function applyCombo(s: AppState, comboId: string, dates: string[], replace = false): AppState {
  const c = s.core.combos.find((x) => x.id === comboId);
  if (!c) return s;
  const live = new Set(s.core.foods.filter((f) => !f.archived).map((f) => f.id));
  const meals = ["preRun", "breakfast", "lunch", "midday", "afternoon", "dinner"];
  const at = (key: string) => meals.indexOf(key.split(":")[0]);
  const foods = Object.entries(c.foods).map(([k, v]) => [k, v.filter((id) => live.has(id))] as const);
  return dates.reduce((st, d) => {
    let base = st;
    if (replace) base = patchWeek(st, weekOf(d), (w) => ({ picks: { ...w.picks, [d]: Object.fromEntries(Object.entries(w.picks[d] ?? {}).filter(([, v]) => v.some((p) => p.eaten))) } }));
    return fillDay(base, d, (slot) => {
      const exact = foods.find(([k]) => k === slot.key)?.[1];
      if (exact?.length) return exact;
      const near = [...foods].sort((a, b) => Math.abs(at(a[0]) - at(slot.key)) - Math.abs(at(b[0]) - at(slot.key)));
      for (const [, ids] of near) { const hit = byMacro(s, ids, slot.macros)[0]; if (hit) return [hit]; }
      return [];
    }, true); // choosing a default day beats an everyday meal
  }, s);
}

/* everyday meals */
const mealFoods = (s: AppState, date: string, id: WindowId) => Object.fromEntries(Object.entries(dayFoods(s, date)).filter(([k]) => k.startsWith(`${id}:`)));
/** Is this day's meal the everyday one? Slots this day doesn't have are ignored. */
export function isUsual(s: AppState, date: string, id: WindowId): boolean {
  const u = s.core.usual[id];
  if (!u || u.since > date) return false;
  const slots = planFor(s, date).windows.find((w) => w.id === id)?.slots ?? [];
  const now = mealFoods(s, date, id);
  return slots.every((x) => (now[x.key] ?? []).join() === (u.foods[x.key] ?? []).join());
}
export const setUsual = (s: AppState, date: string, id: WindowId, today: string): AppState => {
  // Slots only other days have (say, lunch carbs on a rest day) keep what they had.
  const slots = planFor(s, date).windows.find((w) => w.id === id)?.slots.map((x) => x.key) ?? [];
  const kept = Object.fromEntries(Object.entries(s.core.usual[id]?.foods ?? {}).filter(([k]) => !slots.includes(k)));
  return patchCore(s, { usual: { ...s.core.usual, [id]: { since: today, foods: { ...kept, ...mealFoods(s, date, id) } } } });
};
/** Stop repeating it. The day on screen keeps the meal. */
export function stopUsual(s: AppState, date: string, id: WindowId): AppState {
  const keep = Object.entries(picksOn(s, date)).filter(([k]) => k.startsWith(`${id}:`));
  const { [id]: _gone, ...usual } = s.core.usual;
  return keep.reduce((st, [k, v]) => setSlot(st, date, k, v), patchCore(s, { usual }));
}
export const clearDay = (s: AppState, date: string) =>
  patchWeek(s, weekOf(date), (w) => ({ picks: { ...w.picks, [date]: Object.fromEntries(planFor(s, date).windows.flatMap((x) => x.slots.map((y) => [y.key, []]))) } }));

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
