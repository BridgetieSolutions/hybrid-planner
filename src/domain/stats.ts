/** Turns logged days into numbers worth acting on. Pure. */
import { addDays, weekOf } from "./dates";
import { conflictsFor, isRun } from "./engine";
import { findExercise } from "./exercises";
import { e1rm } from "./loads";
import { volume } from "./program";
import { computeDoses } from "./supplements";
import { MACROS } from "./defaults";
import type { AppState, DayPicks, Food, Macro, Muscle, Session } from "./types";
import { picksOn, planFor, sessionsOn } from "../state/planner";

/** Every threshold for the Stats screen. */
export const STAT_RULES = {
  minPerSide: 3, // runs needed on each side before comparing fueled vs not
  minRuns: 3, // easy or medium runs with pace and heart rate before showing a trend
  minFuelDays: 3, // days with food checked off before judging fueling
  jump: 1.3, // this week's miles vs the average of the weeks before
  jumpFloorMiles: 6, // ignore jumps between tiny weeks
  paceGapSec: 5, // smaller pace gaps than this are noise
  beatsPct: 2, // smaller changes than this are noise
  maxRepsForEstimate: 12,
};

export interface Point { date: string; v: number }
export interface LiftTrend { id: string; name: string; points: Point[]; change: number; pct: number }
export interface WeekMiles { week: string; planned: number; done: number; current: boolean }
export interface Rate { hit: number; of: number }
export interface Insight { tone: "good" | "watch" | "info"; text: string }

export interface Stats {
  from: string;
  hasAny: boolean;
  sessions: Rate; runs: Rate; lifts: Rate;
  weeks: WeekMiles[];
  milesTotal: number; longest?: Point;
  beats: Point[]; // heartbeats per mile, steady runs
  lifts1rm: LiftTrend[];
  setsPerWeek: Record<Muscle, number>; setWeeks: number;
  fuelDays: number; fuel: Rate;
  byMacro: { macro: Macro; rate: Rate }[];
  moments: { id: string; name: string; rate: Rate }[];
  topFoods: { name: string; count: number }[];
  plants: number;
  amounts: { name: string; total: string }[];
  doses: Rate;
  weight: Point[]; bodyFat: Point[]; lean: Point[];
  fueledPace?: { fueled: number; not: number; nFueled: number; nNot: number };
  insights: Insight[];
}

export const paceMin = (p?: string): number | undefined => { const m = p?.match(/^\s*(\d{1,2}):([0-5]\d)/); return m ? Number(m[1]) + Number(m[2]) / 60 : undefined; };
export const showPace = (min: number) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const r1 = (n: number) => Math.round(n * 10) / 10;
export const pct = (r: Rate) => (r.of ? Math.round((100 * r.hit) / r.of) : 0);
const isDone = (s: Session) => !!s.log?.done;
const isLift = (s: Session) => !isRun(s) && s.type !== "mobility";

/** First day with anything recorded; days before it never count as missed. */
export function firstActivity(app: AppState): string | undefined {
  const dates = app.core.body.map((b) => b.date);
  for (const w of Object.values(app.weeks)) {
    for (const s of w.sessions ?? []) if (isDone(s) || s.log?.miles || s.items?.some((i) => i.log?.some((l) => l.done))) dates.push(s.date);
    for (const [d, p] of Object.entries(w.picks)) if (Object.values(p).some((x) => x.some((y) => y.eaten))) dates.push(d);
    for (const [d, t] of Object.entries(w.taken)) if (t.length) dates.push(d);
  }
  return dates.sort()[0];
}

const ate = (p: DayPicks, key: string) => !!p[key]?.length && p[key].every((x) => x.eaten);
const steady = (s: Session) => s.type === "medium" || s.type === "easy" || s.type === "long";

export function computeStats(app: AppState, today: string, weeksBack: number): Stats {
  const start = addDays(weekOf(today), -7 * (weeksBack - 1));
  const first = firstActivity(app);
  const from = first && first > start ? first : start;
  const custom = app.core.exercises;
  const foods = new Map<string, Food>(app.core.foods.map((f) => [f.id, f]));

  const st: Stats = {
    from, hasAny: !!first && first <= today, sessions: { hit: 0, of: 0 }, runs: { hit: 0, of: 0 }, lifts: { hit: 0, of: 0 }, weeks: [], milesTotal: 0, beats: [], lifts1rm: [],
    setsPerWeek: volume([]), setWeeks: 0, fuelDays: 0, fuel: { hit: 0, of: 0 }, byMacro: [], moments: [], topFoods: [], plants: 0, amounts: [], doses: { hit: 0, of: 0 },
    weight: [], bodyFat: [], lean: [], insights: [],
  };
  if (!st.hasAny) return st;

  const days: string[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) days.push(d);
  const macro = new Map<Macro, Rate>(MACROS.map((m) => [m, { hit: 0, of: 0 }]));
  const pre: Rate = { hit: 0, of: 0 }, recovery: Rate = { hit: 0, of: 0 }, prior: Rate = { hit: 0, of: 0 };
  const eaten = new Map<string, number>();
  const amounts = new Map<string, Map<string, number>>();
  const best = new Map<string, Point[]>();
  const fueled: number[] = [], not: number[] = [];
  const doneItems: Session["items"] = [];
  let feltHard = 0, felt = 0, conflicts = 0;

  for (const d of days) {
    const ss = sessionsOn(app, d);
    const picks = picksOn(app, d);
    const slots = planFor(app, d).windows.flatMap((w) => w.slots.map((s) => ({ ...s, w: w.id })));
    const tracked = Object.values(picks).some((x) => x.some((y) => y.eaten));

    for (const s of ss) {
      const done = isDone(s);
      if (d < today || done) for (const r of [st.sessions, ...(isRun(s) ? [st.runs] : isLift(s) ? [st.lifts] : [])]) { r.of++; if (done) r.hit++; }
      if (isRun(s) && s.log) {
        const miles = s.log.miles ?? (done ? s.miles : undefined);
        if (miles) { st.milesTotal += miles; if (!st.longest || miles > st.longest.v) st.longest = { date: d, v: miles }; }
        const p = paceMin(s.log.pace);
        if (p && s.log.hr && steady(s)) st.beats.push({ date: d, v: Math.round(p * s.log.hr) });
        // Compare like with like: pace on steady runs, on days food was tracked.
        if (p && tracked && (s.type === "medium" || s.type === "easy")) (ate(picks, "preRun:quick") ? fueled : not).push(p);
      }
      if (s.log?.feel) { felt++; if (s.log.feel === "hard") feltHard++; }
      for (const i of s.items ?? []) {
        const logs = (i.log ?? []).slice(0, i.sets).filter((l) => l?.done);
        if (!logs.length) continue;
        doneItems.push({ ...i, sets: logs.length });
        const ex = findExercise(i.ex, custom);
        // Added weight alone says little on bodyweight lifts, so those stay out of the estimates.
        if (ex.unit !== "reps" || (ex.equipment === "bw" && !ex.custom) || ex.id.startsWith("weighted-") || i.left === undefined) continue;
        const top = Math.max(0, ...logs.filter((l) => l.w && l.r && l.r <= STAT_RULES.maxRepsForEstimate).map((l) => e1rm(l.w!, l.r!, i.left)));
        if (top > 0) { const a = best.get(i.ex) ?? []; const same = a.find((x) => x.date === d); if (same) same.v = Math.max(same.v, Math.round(top)); else a.push({ date: d, v: Math.round(top) }); best.set(i.ex, a); }
      }
    }
    if (conflictsFor(ss, sessionsOn(app, addDays(d, 1))).length && ss.some((s) => isDone(s))) conflicts++;

    if (tracked) {
      st.fuelDays++;
      // Today is still in progress, so only what's eaten counts.
      for (const s of slots) {
        const ok = ate(picks, s.key);
        if (d === today && !ok) continue;
        for (const r of [st.fuel, macro.get(s.macros[0])!, ...(s.w === "preRun" ? [pre] : s.reason === "Recovery" ? [recovery] : s.reason?.endsWith("tomorrow") ? [prior] : [])]) { r.of++; if (ok) r.hit++; }
      }
      const live = new Set(slots.map((s) => s.key));
      for (const [k, list] of Object.entries(picks)) if (live.has(k)) for (const p of list) if (p.eaten) {
        eaten.set(p.foodId, (eaten.get(p.foodId) ?? 0) + 1);
        if (p.amount) { const m = amounts.get(p.foodId) ?? new Map<string, number>(); m.set(p.amount.unit, (m.get(p.amount.unit) ?? 0) + p.amount.n); amounts.set(p.foodId, m); }
      }
    }
    const taken = app.weeks[weekOf(d)]?.taken[d] ?? [];
    const due = computeDoses(ss, app.core.supplements);
    if (taken.length) for (const x of due) { const ok = taken.includes(x.key); if (d === today && !ok) continue; st.doses.of++; if (ok) st.doses.hit++; }
  }

  for (let w = weekOf(from); w <= today; w = addDays(w, 7)) {
    const runs = Array.from({ length: 7 }, (_, i) => sessionsOn(app, addDays(w, i))).flat().filter(isRun);
    st.weeks.push({ week: w, planned: r1(runs.reduce((n, s) => n + (s.from ? 0 : s.miles ?? 0), 0)), done: r1(runs.reduce((n, s) => n + (s.log?.miles ?? (isDone(s) ? s.miles ?? 0 : 0)), 0)), current: w === weekOf(today) });
  }
  st.milesTotal = r1(st.milesTotal);

  st.lifts1rm = [...best].map(([id, points]) => { const change = points[points.length - 1].v - points[0].v; return { id, name: findExercise(id, custom).name, points, change, pct: Math.round((100 * change) / points[0].v) }; })
    .sort((a, b) => b.points.length - a.points.length || b.points[b.points.length - 1].v - a.points[a.points.length - 1].v);
  // Rounded to whole weeks, so a week in progress doesn't distort the average.
  st.setWeeks = Math.max(1, Math.round(days.length / 7));
  const v = volume(doneItems, custom);
  for (const m of Object.keys(v) as Muscle[]) st.setsPerWeek[m] = r1(v[m] / st.setWeeks);

  st.byMacro = MACROS.map((m) => ({ macro: m, rate: macro.get(m)! })).filter((x) => x.rate.of);
  st.moments = [{ id: "pre", name: "Quick carb before runs", rate: pre }, { id: "recovery", name: "Recovery meal after training", rate: recovery }, { id: "prior", name: "Dinner before a hard day", rate: prior }].filter((x) => x.rate.of);
  st.topFoods = [...eaten].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, count]) => ({ name: foods.get(id)?.name ?? "Removed food", count }));
  st.plants = [...eaten.keys()].filter((id) => foods.get(id)?.macro === "greens").length;
  st.amounts = [...amounts].map(([id, m]) => ({ name: foods.get(id)?.name ?? "Removed food", total: [...m].map(([u, n]) => `${r1(n)} ${u}${n !== 1 && !["g", "oz", "tbsp"].includes(u) ? "s" : ""}`).join(" + ") }));

  for (const b of app.core.body.filter((x) => x.date <= today)) {
    st.weight.push({ date: b.date, v: b.weightLb });
    if (b.bodyFat !== undefined) { st.bodyFat.push({ date: b.date, v: b.bodyFat }); st.lean.push({ date: b.date, v: Math.round(b.weightLb * (1 - b.bodyFat / 100)) }); }
  }
  if (fueled.length >= STAT_RULES.minPerSide && not.length >= STAT_RULES.minPerSide) st.fueledPace = { fueled: avg(fueled), not: avg(not), nFueled: fueled.length, nNot: not.length };

  st.insights = insights(st, { feltHard, felt, conflicts });
  return st;
}

/** Change from the first third of the readings to the last third, so one odd run doesn't decide it. */
export function drift(points: Point[]): number | undefined {
  if (points.length < STAT_RULES.minRuns) return undefined;
  const k = Math.max(1, Math.floor(points.length / 3));
  const a = avg(points.slice(0, k).map((p) => p.v)), b = avg(points.slice(-k).map((p) => p.v));
  return (100 * (b - a)) / a;
}

function insights(s: Stats, x: { feltHard: number; felt: number; conflicts: number }): Insight[] {
  const out: Insight[] = [];
  const add = (tone: Insight["tone"], text: string) => out.push({ tone, text });

  // Things to change come first.
  const full = s.weeks.filter((w) => !w.current), cur = s.weeks.find((w) => w.current);
  const recent = full.slice(-4);
  if (cur && recent.length >= 2) {
    const base = avg(recent.map((w) => w.done));
    if (cur.done >= STAT_RULES.jumpFloorMiles && base > 0 && cur.done > base * STAT_RULES.jump) add("watch", `You've run ${cur.done} miles this week against a recent average of ${r1(base)}. That's a big jump, so keep the next few runs easy.`);
  }
  if (x.felt >= 3 && x.feltHard / x.felt >= 0.5) add("watch", `You marked ${x.feltHard} of ${x.felt} lifts "too much". Sets are already coming down; check sleep and food too.`);
  const prior = s.moments.find((m) => m.id === "prior")?.rate, pre = s.moments.find((m) => m.id === "pre")?.rate;
  if (prior && prior.of >= 3 && pct(prior) < 60) add("watch", `You hit the bigger dinner before a hard day ${prior.hit} of ${prior.of} times. It's the easiest fuel win on this page.`);
  if (pre && pre.of >= 3 && pct(pre) < 50) add("watch", `You had a quick carb before ${pre.hit} of ${pre.of} runs.`);
  if (x.conflicts >= 2) add("watch", `Heavy Lower landed the day before a long run or intervals ${x.conflicts} times. Moving it one day would help both.`);

  const d = drift(s.beats);
  if (d !== undefined && d <= -STAT_RULES.beatsPct) add("good", `Your engine is improving: ${Math.abs(Math.round(d))}% fewer heartbeats per mile than when this period started.`);
  else if (d !== undefined && d >= STAT_RULES.beatsPct * 2) add("info", `Steady runs are costing ${Math.round(d)}% more heartbeats per mile. Heat, hills, tiredness or short sleep can all do that.`);
  if (s.fueledPace) {
    const gap = Math.round((s.fueledPace.not - s.fueledPace.fueled) * 60);
    if (Math.abs(gap) >= STAT_RULES.paceGapSec) add(gap > 0 ? "good" : "info", `Easy and medium runs averaged ${Math.abs(gap)} sec a mile ${gap > 0 ? "faster" : "slower"} on days you ate a quick carb first (${s.fueledPace.nFueled} runs with, ${s.fueledPace.nNot} without). A pattern, not proof.`);
  }
  const up = [...s.lifts1rm].filter((l) => l.points.length >= 2 && l.change > 0).sort((a, b) => b.pct - a.pct)[0];
  if (up) add("good", `${up.name} is moving best: estimated max up ${up.change} lb (${up.pct}%).`);
  if (s.sessions.of >= 4 && pct(s.sessions) >= 80) add("good", `You finished ${s.sessions.hit} of ${s.sessions.of} planned sessions. That consistency is what makes the plan work.`);
  else if (s.sessions.of >= 6 && pct(s.sessions) < 60) add("info", `You finished ${s.sessions.hit} of ${s.sessions.of} planned sessions. A plan with fewer days may fit your life better right now.`);
  return out.slice(0, 4);
}
