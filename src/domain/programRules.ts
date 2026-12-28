import type { BlockKind, EventId, GoalId, Muscle, Pattern } from "./types";

/**
 * EVERY TRAINING THRESHOLD LIVES HERE.
 * Volume ranges, adding sets week to week, stopping short of failure and deloads follow the approach published by
 * Dr. Mike Israetel / Renaissance Periodization. Movement patterns, stance variety and the order of a session follow
 * Dr. Pat Davidson's "Rethinking the Big Patterns". Built from public summaries; not affiliated with or endorsed by either.
 */

/** Hard sets per week: [least that grows, most you can usually recover from (low end), (high end)]. */
export const VOLUME: Record<Muscle, { name: string; min: number; max: number; ceiling: number }> = {
  chest: { name: "Chest", min: 6, max: 16, ceiling: 24 },
  back: { name: "Back", min: 8, max: 20, ceiling: 26 },
  delts: { name: "Side delts", min: 8, max: 24, ceiling: 30 },
  quads: { name: "Quads", min: 6, max: 14, ceiling: 18 },
  hams: { name: "Hamstrings", min: 4, max: 8, ceiling: 14 },
  glutes: { name: "Glutes", min: 8, max: 24, ceiling: 30 },
  biceps: { name: "Biceps", min: 10, max: 20, ceiling: 26 },
  triceps: { name: "Triceps", min: 6, max: 16, ceiling: 20 },
  calves: { name: "Calves", min: 6, max: 16, ceiling: 24 },
  abs: { name: "Abs", min: 4, max: 12, ceiling: 20 },
};

type Scheme = { reps: [number, number]; sets: number; rest: number };
export interface KindRules {
  name: string;
  why: string;
  main: Scheme; secondary: Scheme; accessory: Scheme;
  /** Reps left in the tank: first week, last hard week. */
  left: [number, number];
  /** Do sets climb across the block? */
  ramp: boolean;
}
export const KINDS: Record<BlockKind, KindRules> = {
  foundation: { name: "Foundation", why: "Learn the patterns, rebuild tissue tolerance, finish every set with plenty left.", ramp: true, left: [4, 2],
    main: { reps: [8, 10], sets: 2, rest: 120 }, secondary: { reps: [10, 12], sets: 2, rest: 90 }, accessory: { reps: [12, 15], sets: 2, rest: 60 } },
  build: { name: "Muscle", why: "Add size and work capacity. Sets and effort climb each week, then you back off.", ramp: true, left: [3, 1],
    main: { reps: [6, 10], sets: 3, rest: 150 }, secondary: { reps: [8, 12], sets: 3, rest: 120 }, accessory: { reps: [10, 20], sets: 2, rest: 60 } },
  strength: { name: "Strength", why: "Heavier weight, fewer reps, longer rest. Accessories hold the size you built.", ramp: false, left: [3, 1],
    main: { reps: [3, 5], sets: 4, rest: 210 }, secondary: { reps: [6, 8], sets: 3, rest: 150 }, accessory: { reps: [8, 12], sets: 2, rest: 75 } },
  peak: { name: "Peak", why: "Practice heavy singles to triples while total work drops.", ramp: false, left: [2, 1],
    main: { reps: [1, 3], sets: 4, rest: 240 }, secondary: { reps: [4, 6], sets: 2, rest: 180 }, accessory: { reps: [8, 12], sets: 2, rest: 75 } },
  support: { name: "Endurance build", why: "Running leads. Lifting stays heavy but short, so strength holds and legs recover.", ramp: false, left: [3, 2],
    main: { reps: [4, 6], sets: 3, rest: 150 }, secondary: { reps: [6, 10], sets: 2, rest: 120 }, accessory: { reps: [10, 15], sets: 2, rest: 60 } },
  taper: { name: "Taper", why: "Cut volume, keep a little intensity, show up fresh.", ramp: false, left: [4, 4],
    main: { reps: [3, 5], sets: 2, rest: 150 }, secondary: { reps: [6, 8], sets: 1, rest: 120 }, accessory: { reps: [10, 12], sets: 1, rest: 60 } },
};

export const DELOAD = { setFactor: 0.5, left: 4, runFactor: 0.7 };

export interface GoalRules { name: string; desc: string; blocks: [BlockKind, number][]; runGrowth: number; lifts: number; runs: number }
export const GOALS: Record<GoalId, GoalRules> = {
  shape: { name: "Get back in shape", desc: "Ease in, rebuild the base, then push.", blocks: [["foundation", 4], ["build", 5], ["strength", 4]], runGrowth: 1.07, lifts: 3, runs: 3 },
  strength: { name: "Increase strength", desc: "Build muscle, then turn it into heavier lifts.", blocks: [["build", 5], ["strength", 5], ["peak", 4]], runGrowth: 1, lifts: 4, runs: 2 },
  muscle: { name: "Build muscle", desc: "Three blocks of climbing volume with new lifts each block.", blocks: [["build", 5], ["build", 5], ["build", 5]], runGrowth: 1, lifts: 4, runs: 2 },
  endurance: { name: "Increase endurance", desc: "Run volume climbs while lifting holds strength.", blocks: [["support", 4], ["support", 4], ["support", 4]], runGrowth: 1.1, lifts: 2, runs: 4 },
  hybrid: { name: "Hybrid: strength + running", desc: "Move both forward, with hard days kept apart.", blocks: [["build", 5], ["strength", 5], ["support", 4]], runGrowth: 1.05, lifts: 3, runs: 4 },
  foundation: { name: "Build a foundational routine", desc: "Simple full-body work and a habit that sticks.", blocks: [["foundation", 4], ["foundation", 4], ["build", 5]], runGrowth: 1.05, lifts: 3, runs: 2 },
  event: { name: "Train for an event", desc: "Counts back from your date and tapers you in.", blocks: [], runGrowth: 1.1, lifts: 2, runs: 4 },
};

export interface EventRules {
  name: string;
  /** Longest training run at the top of the plan, in miles. */
  peakLong: number;
  taper: number; // weeks, including event week
  weeks: number; // sensible minimum
  miles?: number; // distance on the day
  strength?: boolean; // lifting leads
  conditioning?: boolean;
  ruck?: boolean;
  /** Lifts the event tests, forced into their pattern's slot. */
  use?: Partial<Record<Pattern, string>>;
}
export const EVENTS: Record<EventId, EventRules> = {
  "5k": { name: "5K", peakLong: 7, taper: 1, weeks: 6, miles: 3.1 },
  "10k": { name: "10K", peakLong: 9, taper: 1, weeks: 8, miles: 6.2 },
  half: { name: "Half marathon", peakLong: 12, taper: 2, weeks: 12, miles: 13.1 },
  marathon: { name: "Marathon", peakLong: 20, taper: 3, weeks: 16, miles: 26.2 },
  hyrox: { name: "Fitness race (HYROX style)", peakLong: 8, taper: 1, weeks: 10, miles: 5, conditioning: true, use: { carry: "farmer-s-carry", split: "walking-lunge" } },
  obstacle: { name: "Obstacle race", peakLong: 10, taper: 1, weeks: 10, miles: 6, conditioning: true, use: { vpull: "pull-up", carry: "sandbag-carry" } },
  military: { name: "Military fitness test", peakLong: 6, taper: 1, weeks: 8, miles: 2, conditioning: true, use: { hinge: "trap-bar-deadlift", hpush: "hand-release-push-up", core: "plank", carry: "farmer-s-carry" } },
  ruck: { name: "Ruck / long hike", peakLong: 10, taper: 1, weeks: 10, miles: 12, ruck: true, use: { split: "step-up" } },
  meet: { name: "Powerlifting meet", peakLong: 4, taper: 1, weeks: 10, strength: true, use: { squat: "back-squat", hinge: "conventional-deadlift", hpush: "barbell-bench-press" } },
};

/** Exercises that fit, by session length (minutes). Prep comes on top. */
export const SLOTS_BY_MINUTES: Record<number, number> = { 30: 4, 45: 6, 60: 7, 75: 9 };

/** Shown on the easy end; "medium" matches 140-150 bpm for a 38-year-old. Share of estimated max heart rate (208 - 0.7 x age). */
export const HR = { medium: [0.77, 0.83], easyMax: 0.75 };

export const INTERVALS = ["8 x 1 min", "10 x 1 min", "6 x 2 min", "5 x 3 min", "4 x 4 min"];

/** Grams per kg of body weight per day, International Society of Sports Nutrition (2017). */
export const PROTEIN_G_PER_KG: [number, number] = [1.4, 2.0];
