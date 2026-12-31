/** Turns a profile into a program. Pure. */
import { addDays, dow, weekOf } from "./dates";
import { easyHr, mediumHr } from "./body";
import { EXERCISES, findExercise } from "./exercises";
import { DELOAD, EVENTS, GOALS, INTERVALS, KINDS, SLOTS_BY_MINUTES, VOLUME } from "./programRules";
import type { Block, BlockKind, Exercise, Feel, LayoutSlot, LiftDay, LiftItem, LiftType, Muscle, Pattern, Profile, Program, RunType, RunWeek, Session, TrainingBlock } from "./types";

/* ---------- blocks ---------- */
type Plan = { kind: BlockKind; weeks: number; deload: boolean };

function splitWeeks(n: number): number[] {
  if (n <= 0) return [];
  const k = Math.ceil(n / 5);
  return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
}
export const weeksUntil = (start: string, date: string) =>
  Math.round((Date.parse(weekOf(date)) - Date.parse(weekOf(start))) / 6048e5) + 1;

function planBlocks(p: Profile, start: string): Plan[] {
  if (p.goal !== "event") return GOALS[p.goal].blocks.map(([kind, weeks]) => ({ kind, weeks, deload: true }));
  const ev = EVENTS[p.event!];
  const total = weeksUntil(start, p.eventDate!);
  const taper = Math.min(ev.taper, total);
  const sizes = splitWeeks(total - taper);
  const fresh = p.experience === "new" || p.experience === "returning";
  const kinds = sizes.map((_, i): BlockKind => {
    const fromEnd = sizes.length - 1 - i;
    if (ev.strength) return fromEnd === 0 ? "peak" : fromEnd <= 2 ? "strength" : "build";
    if (i === 0 && fresh && sizes.length > 1) return "foundation";
    return ev.conditioning && fromEnd > 0 ? "build" : "support";
  });
  return [
    // The block that runs into the taper skips its own easy week; the taper is the easy week.
    ...sizes.map((weeks, i) => ({ kind: kinds[i], weeks, deload: weeks >= 3 && i < sizes.length - 1 })),
    { kind: "taper" as const, weeks: taper, deload: false },
  ];
}

/* ---------- lift days ---------- */
type Role = "main" | "secondary" | "accessory";
type Slot = [Pattern, Role?];
/** Highest priority first; short sessions keep the front of the list. */
const DAYS: Record<string, { name: string; type: LiftType; slots: Slot[] }> = {
  lowerA: { name: "Lower A", type: "lower", slots: [["squat", "main"], ["hinge1", "secondary"], ["split", "secondary"], ["core"], ["hamcurl"], ["jump"], ["calves"], ["lateral"], ["carry"]] },
  lowerB: { name: "Lower B", type: "lower", slots: [["hinge", "main"], ["split", "secondary"], ["squat", "accessory"], ["core"], ["lateral"], ["calves"], ["jump"], ["hamcurl"], ["carry"]] },
  upperA: { name: "Upper A", type: "upper", slots: [["hpush", "main"], ["hpull", "secondary"], ["vpull", "secondary"], ["vpush", "secondary"], ["sidedelt"], ["biceps"], ["triceps"], ["throw"], ["reardelt"]] },
  upperB: { name: "Upper B", type: "upper", slots: [["vpull", "main"], ["hpush", "secondary"], ["hpull", "secondary"], ["sidedelt"], ["triceps"], ["biceps"], ["vpush", "secondary"], ["throw"], ["reardelt"]] },
  mixed: { name: "Full Body + Carries", type: "full", slots: [["hinge", "main"], ["hpush", "secondary"], ["vpull", "secondary"], ["carry"], ["lateral"], ["throw"], ["sidedelt"], ["biceps"], ["core"]] },
  fullA: { name: "Full Body A", type: "full", slots: [["squat", "main"], ["hpush", "secondary"], ["hpull", "secondary"], ["core"], ["hinge1", "accessory"], ["sidedelt"], ["biceps"], ["jump"], ["calves"]] },
  fullB: { name: "Full Body B", type: "full", slots: [["hinge", "main"], ["vpull", "secondary"], ["vpush", "secondary"], ["carry"], ["split", "accessory"], ["triceps"], ["calves"], ["throw"], ["biceps"]] },
  fullC: { name: "Full Body C", type: "full", slots: [["split", "main"], ["hpush", "secondary"], ["hpull", "secondary"], ["core"], ["lateral"], ["hamcurl"], ["sidedelt"], ["triceps"], ["carry"]] },
};
const splitFor = (p: Pick<Profile, "lifts" | "experience" | "goal">): string[] => {
  const simple = p.experience === "new" || p.goal === "foundation";
  if (p.lifts <= 2) return ["fullA", "fullB"].slice(0, p.lifts);
  if (p.lifts === 3) return simple ? ["fullA", "fullB", "fullC"] : ["lowerA", "upperA", "mixed"];
  return ["lowerA", "upperA", "lowerB", "upperB", "mixed"].slice(0, p.lifts);
};

const ORDER: Block[] = ["prep", "power", "main", "secondary", "accessory", "core", "cond"];
const TIER = { gym: ["gym", "db", "bw"], db: ["db", "bw"], bw: ["bw"] };
type Fit = Pick<Profile, "equipment" | "limits" | "experience">;

/** Lifts in a pattern that suit this person, best first. */
export function options(pattern: Pattern, p: Fit, easy = false): Exercise[] {
  const cap = p.experience === "new" ? 1 : p.experience === "advanced" ? 3 : 2;
  const fits = EXERCISES.filter((e) => e.pattern === pattern && TIER[p.equipment].includes(e.equipment) && !e.stress.some((s) => p.limits.includes(s)));
  const ok = fits.filter((e) => e.level <= (easy ? Math.min(cap, 1) : cap));
  // Bodyweight versions are the fallback when there's equipment, not the default.
  const loaded = p.equipment === "bw" || ["reset", "core", "cond", "jump"].includes(pattern) ? ok : ok.filter((e) => e.equipment !== "bw");
  return loaded.length ? loaded : ok.length ? ok : fits;
}

/** Sets, reps and rest for a lift in a given slot. */
export function prescribe(ex: Exercise, block: Block, kind: BlockKind, sets?: number): Omit<LiftItem, "id" | "log"> {
  const base = { ex: ex.id, block };
  if (block === "prep") return { ...base, sets: sets ?? 2, lo: ex.minReps, hi: ex.minReps, rest: 15 };
  if (block === "power") return { ...base, sets: sets ?? 3, lo: ex.minReps, hi: ex.minReps + 2, rest: 75 };
  if (block === "cond") return { ...base, sets: sets ?? 5, lo: ex.minReps, hi: ex.minReps, rest: 60 };
  if (ex.unit !== "reps") return { ...base, sets: sets ?? (kind === "taper" ? 1 : 3), lo: ex.minReps, hi: Math.round(ex.minReps * 1.5), rest: 60 };
  const s = KINDS[kind][block === "main" ? "main" : block === "secondary" ? "secondary" : "accessory"];
  // Dumbbell, machine and bodyweight lifts don't suit very low reps: slide the range up.
  const shift = Math.max(0, ex.minReps - s.reps[0]);
  return { ...base, sets: sets ?? s.sets, lo: s.reps[0] + shift, hi: s.reps[1] + shift, rest: s.rest };
}

function buildDay(key: string, p: Profile, kind: BlockKind, blockIdx: number, used: Set<string>): LiftDay {
  const def = DAYS[key];
  const ev = p.event ? EVENTS[p.event] : undefined;
  let slots = def.slots.filter(([pt]) => !((pt === "jump" || pt === "throw") && (kind === "foundation" || kind === "taper" || p.experience === "new")));
  if (ev?.conditioning || (p.goal === "shape" && def.type === "full")) slots = [...slots.slice(0, 3), ["cond"], ...slots.slice(3)];
  slots = slots.slice(0, SLOTS_BY_MINUTES[p.minutes] ?? 7);

  const items: Omit<LiftItem, "id">[] = [];
  const today = new Set<string>();
  const add = (pattern: Pattern, role?: Role) => {
    const pool = options(pattern, p, kind === "foundation");
    if (!pool.length) return;
    const block: Block = role ?? (pattern === "reset" ? "prep" : pattern === "jump" || pattern === "throw" ? "power" : pattern === "carry" || pattern === "core" ? "core" : pattern === "cond" ? "cond" : "accessory");
    const forced = ev?.use?.[pattern];
    const heavy = role === "main" && (kind === "strength" || kind === "peak" || kind === "support" || kind === "taper");
    const from = heavy ? 0 : blockIdx % Math.min(pool.length, 3); // new variation each block, same lift within a block
    const turn = [...pool.slice(from), ...pool.slice(0, from)];
    const ex = (forced && role !== "secondary" && !today.has(forced) && pool.find((e) => e.id === forced))
      || turn.find((e) => !used.has(e.id) && !today.has(e.id)) || turn.find((e) => !today.has(e.id));
    if (!ex) return;
    used.add(ex.id); today.add(ex.id);
    items.push(prescribe(ex, block, kind));
  };
  add("reset"); if (p.minutes >= 45) add("reset");
  for (const [pattern, role] of slots) add(pattern, role);

  if (p.experience === "new" || p.experience === "returning")
    for (const it of items) if (["main", "secondary"].includes(it.block)) it.sets = Math.min(it.sets, 3);
  return {
    name: def.name, type: def.type,
    items: items.sort((a, b) => ORDER.indexOf(a.block) - ORDER.indexOf(b.block)).map((it, i) => ({ ...it, id: `${key}-${i}` })),
  };
}

const LEGS: Pattern[] = ["squat", "split", "hinge", "hinge1", "lateral"];
/** One week of a block: sets climb, reps-in-the-tank fall, last week backs off. */
export function progress(item: LiftItem, block: { kind: BlockKind; weeks: number; deload: boolean }, week: number, runs: number, floor: number, nudge = 0): LiftItem {
  const k = KINDS[block.kind];
  const hard = ["main", "secondary", "accessory"].includes(item.block);
  if (block.deload && week === block.weeks - 1)
    return { ...item, sets: Math.max(1, Math.ceil(item.sets * DELOAD.setFactor)), ...(hard ? { left: DELOAD.left } : {}) };
  const loading = block.weeks - (block.deload ? 1 : 0);
  let sets = item.sets;
  if (k.ramp && hard) {
    const legs = LEGS.includes(findExercise(item.ex).pattern);
    const climb = item.block === "accessory" ? Math.min(week, 2) : item.block === "secondary" ? Math.min(Math.floor((week + 1) / 2), 1) : week >= 2 ? 1 : 0;
    sets += legs && runs >= 3 ? Math.min(climb, 1) : climb; // running already loads the legs
  }
  if (hard && item.block !== "main") sets = Math.max(1, sets + nudge);
  const t = loading > 1 ? week / (loading - 1) : 0;
  const left = Math.max(floor, Math.round(k.left[0] + (k.left[1] - k.left[0]) * t));
  return { ...item, sets, ...(hard ? { left } : {}) };
}

/* ---------- weekly volume ---------- */
export function volume(items: LiftItem[], custom: Exercise[] = []): Record<Muscle, number> {
  const out = Object.fromEntries(Object.keys(VOLUME).map((m) => [m, 0])) as Record<Muscle, number>;
  for (const it of items) {
    if (["prep", "power", "cond"].includes(it.block)) continue;
    for (const [m, x] of Object.entries(findExercise(it.ex, custom).muscles)) out[m as Muscle] += it.sets * x!;
  }
  return out;
}
/** Trim accessories (then secondaries) until the hardest week fits under every muscle's ceiling. */
function trim(b: TrainingBlock, runs: number, floor: number) {
  const peakWeek = b.weeks - (b.deload ? 2 : 1);
  for (let guard = 0; guard < 60; guard++) {
    const v = volume(b.days.flatMap((d) => d.items.map((i) => progress(i, b, Math.max(0, peakWeek), runs, floor))));
    const over = (Object.keys(VOLUME) as Muscle[]).find((m) => v[m] > VOLUME[m].ceiling);
    if (!over) return;
    const hit = b.days.flatMap((d) => d.items).filter((i) => i.block !== "main" && !(i.block === "secondary" && i.sets === 1) && findExercise(i.ex).muscles[over]).sort((a, c) => ORDER.indexOf(c.block) - ORDER.indexOf(a.block) || c.sets - a.sets)[0];
    if (!hit) return;
    // Down to one set and still over: drop the lift.
    if (hit.sets > 1) hit.sets--; else for (const d of b.days) d.items = d.items.filter((i) => i !== hit);
  }
}

/** In size and strength blocks, add accessory sets until week one reaches each muscle's minimum, if a direct lift is there to carry them. */
function fill(b: TrainingBlock, runs: number, floor: number) {
  if (b.kind !== "build" && b.kind !== "strength") return;
  for (const m of Object.keys(VOLUME) as Muscle[]) for (let guard = 0; guard < 12; guard++) {
    const items = b.days.flatMap((d) => d.items);
    if (volume(items.map((i) => progress(i, b, 0, runs, floor)))[m] >= VOLUME[m].min) break;
    const hit = items.filter((i) => ["secondary", "accessory", "core"].includes(i.block) && i.sets < 4 && findExercise(i.ex).muscles[m] === 1).sort((x, y) => x.sets - y.sets)[0];
    if (!hit) break;
    hit.sets++;
  }
}

/* ---------- running ---------- */
const half = (n: number) => Math.round(n * 2) / 2;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

function planRuns(p: Profile, blocks: Plan[]): RunWeek[] {
  const ev = p.event && p.goal === "event" ? EVENTS[p.event] : undefined;
  const first = clamp(p.longestRun, 1.5, 22);
  const top = ev ? Math.max(ev.peakLong, Math.min(first, ev.peakLong * 1.2)) : Math.max(first, p.goal === "endurance" ? 14 : 10);
  const growth = GOALS[p.goal].runGrowth;
  let long = Math.min(first, top);
  let began = false;
  const out: RunWeek[] = [];
  for (const b of blocks)
    for (let w = 0; w < b.weeks; w++) {
      const down = b.deload && w === b.weeks - 1;
      let miles: number;
      if (b.kind === "taper") miles = long * [0.65, 0.45, 0.3][clamp(3 - b.weeks + w, 0, 2)];
      else if (down) miles = long * DELOAD.runFactor;
      else {
        if (began) long = Math.min(top, growth === 1 ? long : Math.max(long * growth, long + 0.25));
        began = true;
        miles = long;
      }
      const f = down || b.kind === "taper" ? 0.75 : 1;
      out.push({ long: Math.max(1.5, half(miles)), medium: half(clamp(long * 0.6, 1.5, 8) * f) || 1.5, easy: half(clamp(long * 0.4, 1.5, 5) * f) || 1.5, speed: half(clamp(long * 0.4, 2, 5) * f) });
    }
  return out;
}
const RUN_MIX: RunType[][] = [[], ["medium"], ["long", "medium"], ["long", "speed", "medium"], ["long", "speed", "medium", "medium"], ["long", "speed", "medium", "medium", "easy"]];

/* ---------- which day gets what ---------- */
function combos<T>(xs: T[], k: number): T[][] {
  if (k === 0) return [[]];
  return xs.flatMap((x, i) => combos(xs.slice(i + 1), k - 1).map((c) => [x, ...c]));
}
export function layoutWeek(p: Profile, lifts: LiftType[], runs: RunType[]): LayoutSlot[] {
  const days = [...new Set(p.days)].sort();
  const hasLong = runs.includes("long");
  const longDay = days.includes(p.longDay) ? p.longDay : days[days.length - 1];
  const rest = runs.filter((r) => r !== "long");
  const hasSpeed = rest.includes("speed");
  const steady = rest.filter((r) => r !== "speed");
  const free = days.filter((d) => !hasLong || d !== longDay);
  let best: { cost: number; lift: (number | undefined)[]; run: (RunType | undefined)[] } | null = null;

  for (const speedDay of hasSpeed ? free : [undefined])
    for (const steadyDays of combos(free.filter((d) => d !== speedDay), steady.length)) {
      const run: (RunType | undefined)[] = Array(7).fill(undefined);
      if (hasLong) run[longDay] = "long";
      if (speedDay !== undefined) run[speedDay] = "speed";
      steadyDays.forEach((d, i) => { run[d] = steady[i]; });
      for (const liftDays of combos(days, lifts.length))
        for (let turn = 0; turn < Math.max(1, lifts.length); turn++) {
          const lift: (number | undefined)[] = Array(7).fill(undefined);
          liftDays.forEach((d, i) => { lift[d] = (i + turn) % lifts.length; });
          let cost = turn * 0.1;
          let busy = 0;
          for (let d = 0; d < 7; d++) {
            const n = (d + 1) % 7;
            const a = lift[d] === undefined ? undefined : lifts[lift[d]!];
            const b = lift[n] === undefined ? undefined : lifts[lift[n]!];
            if (a || run[d]) busy++;
            if (a && run[d]) cost += p.doubles ? 6 : 1000;
            if (a && run[d] === "long") cost += 25;
            if (a === "lower" && run[d] === "speed") cost -= 5; // hard days hard, easy days easy
            if (a === "lower") cost += run[n] === "long" ? 100 : run[n] === "speed" ? 60 : 0;
            if (a === "full") cost += run[n] === "long" ? 20 : run[n] === "speed" ? 10 : 0;
            if (run[d] === "speed" && run[n] === "long") cost += 25;
            if (run[d] === "long" && run[n] === "speed") cost += 25;
            if (run[d] === "long" && a !== "lower" && b === "lower") cost += 8;
            if (a && b) cost += a === b ? 20 : a === "upper" || b === "upper" ? 4 : 14;
          }
          if (busy === 7) cost += 30;
          if (!best || cost < best.cost) best = { cost, lift, run };
        }
    }
  if (!best) return [];
  const out: LayoutSlot[] = [];
  for (let d = 0; d < 7; d++) {
    const r = best.run[d]; const l = best.lift[d];
    const both = !!r && l !== undefined;
    if (r) out.push({ dow: d, time: both ? "AM" : p.time, kind: "run", run: r });
    if (l !== undefined) out.push({ dow: d, time: both ? "PM" : p.time, kind: "lift", day: l });
  }
  if (p.mobility) {
    const open = days.filter((d) => !out.some((s) => s.dow === d));
    const pick = open.find((d) => hasLong && (d + 1) % 7 === longDay) ?? open[0];
    if (pick !== undefined && open.length + (7 - days.length) > 1) out.push({ dow: pick, time: p.time, kind: "mobility" });
    else if (pick !== undefined && hasLong) out.push({ dow: pick, time: p.time, kind: "mobility" });
  }
  return out;
}

/* ---------- put together ---------- */
/** Fit the ask to the days available. */
export function fitCounts(p: Profile): { lifts: number; runs: number } {
  let { lifts, runs } = p;
  const n = new Set(p.days).size;
  lifts = Math.min(lifts, n); runs = Math.min(runs, n);
  while (!p.doubles && lifts + runs > n) {
    const lead = p.goal === "strength" || p.goal === "muscle" || p.event === "meet";
    if (lead ? runs > 0 : lifts <= 1 || runs > lifts + 2) runs--; else lifts--;
  }
  return { lifts, runs };
}
const floorFor = (p: Pick<Profile, "experience">) => (p.experience === "new" || p.experience === "returning" ? 2 : 1);

export function buildProgram(p: Profile, startDate: string): Program {
  const start = weekOf(startDate);
  const plan = planBlocks(p, start);
  const { lifts, runs } = fitCounts(p);
  const q = { ...p, lifts, runs };
  const keys = lifts ? splitFor(q) : [];
  const blocks: TrainingBlock[] = plan.map((b, i) => {
    const used = new Set<string>();
    const tb = { ...b, days: keys.map((k) => buildDay(k, q, b.kind, b.kind === "taper" ? Math.max(0, i - 1) : i, used)) };
    if (p.minutes >= 60 && p.experience !== "new" && p.experience !== "returning") fill(tb, runs, floorFor(p));
    trim(tb, runs, floorFor(p));
    return tb;
  });
  const runWeeks = planRuns(q, plan);
  const notes: string[] = [];
  if (lifts < p.lifts || runs < p.runs) notes.push(`Your available days fit ${lifts} lift${lifts === 1 ? "" : "s"} and ${runs} run${runs === 1 ? "" : "s"}. Allow two-a-days or add a day for more.`);
  if (p.goal === "event") {
    const ev = EVENTS[p.event!];
    const total = runWeeks.length;
    if (total < ev.weeks) notes.push(`${total} week${total === 1 ? "" : "s"} is short for this. ${ev.weeks}+ is the usual minimum, so treat the day as a finish, not a peak.`);
    const peak = Math.max(...runWeeks.map((r) => r.long));
    if (!ev.strength && runs > 0 && ev.miles && ev.miles > 6 && peak < ev.peakLong * 0.8) notes.push(`From a ${p.longestRun} mile longest run, you'd top out near ${peak} miles before the day. Consider a later date or a shorter event.`);
    if (!ev.strength && runs === 0) notes.push("This event involves running, and your plan has none.");
  }
  return { id: `p${Date.now().toString(36)}`, goal: p.goal, ...(p.goal === "event" ? { event: p.event, eventDate: p.eventDate } : {}), start, blocks, runs: runWeeks, layout: layoutWeek(q, blocks[0].days.map((d) => d.type), RUN_MIX[runs]), notes };
}

/** Endurance plans repeat one kind of block, so name them by their place in the build. */
export function blockName(g: Pick<Program, "blocks">, i: number): string {
  const k = g.blocks[i].kind;
  const same = g.blocks.map((b, n) => (b.kind === k ? n : -1)).filter((n) => n >= 0);
  if (k === "taper" || same.length < 2) return KINDS[k].name;
  if (k === "support") return i === same[0] ? "Endurance base" : i === same[same.length - 1] ? "Endurance peak" : "Endurance build";
  return `${KINDS[k].name} ${same.indexOf(i) + 1}`;
}
export const totalWeeks = (g: Program) => g.runs.length;
export interface Position { index: number; block: number; week: number; finished: boolean }
/** Where a calendar week sits. After the last week the plan idles at its first-week level. */
export function locate(g: Program, week: string): Position | null {
  const index = Math.round((Date.parse(week) - Date.parse(g.start)) / 6048e5);
  if (index < 0) return null;
  let i = index;
  for (let b = 0; b < g.blocks.length; b++) { if (i < g.blocks[b].weeks) return { index, block: b, week: i, finished: false }; i -= g.blocks[b].weeks; }
  return { index, block: 0, week: 0, finished: true };
}

const paceAdd = (pace: string, sec: number) => {
  const m = pace.match(/(\d+):(\d\d)/); if (!m) return pace;
  const t = Number(m[1]) * 60 + Number(m[2]) + sec;
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};
export const speedPace = (easy: string) => paceAdd(easy, -120);

export const mobilityItems = (p: Fit | null, week = 0): LiftItem[] => {
  const pool = options("reset", p ?? { equipment: "gym", limits: [], experience: "regular" });
  return Array.from({ length: Math.min(6, pool.length) }, (_, i) => pool[(i + week) % pool.length]).map((e, i) => ({ ...prescribe(e, "prep", "foundation", 3), id: `mob-${i}` }));
};
/** A sensible day for a lift added by hand. */
export function starterItems(type: LiftType, p: Profile | null): LiftItem[] {
  if (type === "mobility") return mobilityItems(p);
  const base = p ?? ({ goal: "hybrid", equipment: "gym", limits: [], experience: "regular", minutes: 60, runs: 4, lifts: 3 } as unknown as Profile);
  return buildDay({ lower: "lowerA", upper: "upperA", full: "mixed" }[type], base, "build", 0, new Set()).items.map((i) => (["main", "secondary", "accessory"].includes(i.block) ? { ...i, left: 2 } : i));
}

const LIBRARY = [["fullA", "fullB", "fullC"], ["lowerA", "lowerB"], ["upperA", "upperB"], ["mixed"]];
/** Every named lift day any plan can use, built for this person's equipment, time and limits. Same names on everyone's phone. */
export function libraryDays(p: Profile, kind: BlockKind, blockIdx = 0): LiftDay[] {
  return LIBRARY.flatMap((group) => { const used = new Set<string>(); return group.map((k) => buildDay(k, p, kind, blockIdx, used)); });
}

/** The program's sessions for one calendar week. `feel` holds earlier answers in this block, per lift day. */
export function programSessions(g: Program, p: Profile, week: string, feel: (block: number, day: number) => Feel[] = () => []): Session[] | null {
  const at = locate(g, week);
  if (!at) return null;
  const block = g.blocks[at.block];
  const miles = g.runs[at.finished ? 0 : at.index];
  const ev = g.event ? EVENTS[g.event] : undefined;
  const fresh = (p.experience === "new" || p.experience === "returning") && at.block === 0 && g.blocks.length > 2;
  const easyWeek = (block.deload && at.week === block.weeks - 1) || block.kind === "taper";
  const eventWeek = !at.finished && !!g.eventDate && weekOf(g.eventDate) === week;
  const eventDow = g.eventDate ? dow(g.eventDate) : -1;

  const runCount = g.layout.filter((s) => s.kind === "run").length;
  const out: Session[] = [];
  g.layout.forEach((s, slot) => {
    if (eventWeek && s.dow >= eventDow - 1) return; // day before: rest
    if (eventWeek && s.kind === "lift" && s.dow > eventDow - 3) return;
    const base = { id: `g${slot}-${week}`, date: addDays(week, s.dow), time: s.time, slot, block: at.block };
    if (s.kind === "mobility") { out.push({ ...base, type: "mobility", items: mobilityItems(p, at.index) }); return; }
    if (s.kind === "lift") {
      const day = block.days[s.day]; if (!day) return;
      const nudge = Math.max(-2, Math.min(2, feel(at.block, slot).reduce((n, f) => n + (f === "easy" ? 1 : f === "hard" ? -1 : 0), 0)));
      out.push({ ...base, type: day.type, title: day.name, items: day.items.map((i) => progress(i, block, at.week, runCount, floorFor(p), nudge)) });
      return;
    }
    const type: RunType = s.run === "speed" && fresh ? "easy" : s.run;
    const ruck = ev?.ruck && type === "long";
    const m = type === "speed" ? miles.speed : miles[type];
    const reps = easyWeek ? "6 x 1 min" : INTERVALS[at.index % INTERVALS.length];
    const text: Record<RunType, string> = {
      long: ruck ? "With your pack. Add distance before weight." : "Warm up walk/jog, then steady maintainable pace. Open up on downhills and flats.",
      medium: `5 min warmup at ${p.easyPace}/mi, then hold the HR zone.`,
      speed: `7 min warmup at ${p.easyPace}/mi. ${reps} at ${speedPace(p.easyPace)}/mi, equal time easy between. Easy jog to finish.`,
      easy: s.run === "speed" ? "Easy pace. Finish with 6 x 20 sec quick strides, full recovery." : "Flush run.",
    };
    out.push({ ...base, type, ...(ruck ? { title: "Long Ruck" } : {}), miles: m, notes: text[type],
      ...(type === "speed" ? { pace: `${speedPace(p.easyPace)}/mi` } : type === "long" ? {} : { hr: type === "medium" ? mediumHr(p.age) : easyHr(p.age) }) });
  });
  if (eventWeek) out.push({ id: `event-${week}`, date: g.eventDate!, time: "AM", type: ev!.strength ? "lower" : "long", title: ev!.name, miles: ev!.strength ? undefined : ev!.miles, notes: "Event day.", block: at.block });
  return out;
}

/** Rough length of a lift, minutes. */
export const estLiftMinutes = (items: LiftItem[]) => Math.round(items.reduce((n, i) => n + i.sets * (i.rest + (i.block === "prep" ? 30 : 40)), 0) / 60);
