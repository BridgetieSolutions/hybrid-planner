import type { SendTo } from "./send";
import type { Aisles } from "./shopping";
export type RunType = "long" | "speed" | "medium" | "easy";
export type LiftType = "lower" | "upper" | "full" | "mobility";
export type SessionType = RunType | LiftType;
export type TimeSlot = "AM" | "PM";

/** Editable defaults for a session type. */
export interface SessionTargets {
  miles?: number;
  pace?: string;
  hr?: string;
  notes?: string;
}

export interface SessionLog {
  done?: boolean;
  miles?: number;
  pace?: string;
  hr?: number;
  cadence?: number;
  /** How the lift felt; nudges the same day's sets next week. */
  feel?: Feel;
}
export type Feel = "easy" | "right" | "hard";

export interface Session extends SessionTargets {
  id: string;
  date: string; // YYYY-MM-DD, local
  type: SessionType;
  time: TimeSlot;
  log?: SessionLog;
  title?: string;
  shared?: boolean; // accepted from someone else
  items?: LiftItem[];
  /** Where this came from in the program: layout slot + block. */
  slot?: number;
  block?: number;
  /** The rest of a run that was cut short: that session. Its miles were already planned there. */
  from?: string;
}

export type Macro = "quick" | "complex" | "protein" | "greens" | "fat" | "electrolytes";
export type Level = "Light" | "Light-Moderate" | "Moderate" | "Moderate-High" | "High";
export type WindowId = "preRun" | "breakfast" | "lunch" | "midday" | "afternoon" | "dinner";

export interface MacroSlot {
  /** Stable across recalculation, so a pick survives a schedule change when its slot does. */
  key: string;
  macros: Macro[]; // more than one = either category fits (e.g. Quick/Complex Carb)
  level?: Level;
  reason?: string;
}

export interface MealWindow {
  id: WindowId;
  label: string;
  hint?: string;
  slots: MacroSlot[];
}

export type DayType = "rest" | "run" | "lift" | "double";

export interface DayPlan {
  dayType: DayType;
  windows: MealWindow[];
}

/** Per one unit, in grams. */
export interface FoodFacts { unit: AmountUnit; carbs: number; protein: number; fat: number; grams?: number; step?: number; max?: number; note?: string }
export type PortionSize = "smaller" | "standard" | "larger";

export interface Food {
  id: string;
  name: string;
  macro: Macro;
  fav?: boolean;
  archived?: boolean; // removed from the bank, kept so old picks still have a name
  magnesiumMg?: number;
  unit?: AmountUnit; // last unit used when recording amounts
  facts?: FoodFacts; // from the label, entered by the user
}

export const UNITS = ["g", "oz", "cup", "tbsp", "piece", "scoop", "serving"] as const;
export type AmountUnit = (typeof UNITS)[number];
export interface Amount { n: number; unit: AmountUnit }

export interface Pick {
  foodId: string;
  eaten?: boolean;
  amount?: Amount;
}
/** slot key -> foods picked */
export type DayPicks = Record<string, Pick[]>;

/** A default meal day. */
export interface Combo {
  id: string;
  name: string;
  foods: Record<string, string[]>; // slot key -> food ids
}

/* ---------- supplements ---------- */
export type DoseTime = "breakfast" | "pre" | "during" | "recovery" | "dinner" | "bed";
export type DoseWhen = "daily" | "training" | "long60";

export interface Supplement {
  id: string;
  name: string;
  brand?: string;
  serving: string; // per dose
  times: DoseTime[];
  when: DoseWhen;
  label?: string; // what the product label says
  url?: string;
  magnesiumMg?: number; // per dose
  on: boolean;
  custom?: boolean;
}

export interface Dose {
  key: string;
  supplementId: string;
  name: string;
  serving: string;
  time: DoseTime;
  timeLabel: string;
  magnesiumMg: number;
}

/* ---------- persisted state ---------- */
export interface TemplateEntry extends SessionTargets {
  dow: number; // 0 = Monday
  type: SessionType;
  time: TimeSlot;
}

export interface CoreData {
  v: 1;
  targets: Record<SessionType, SessionTargets>;
  template: TemplateEntry[];
  foods: Food[];
  combos: Combo[];
  supplements: Supplement[];
  profile: Profile | null;
  program: Program | null;
  body: BodyEntry[];
  exercises: Exercise[]; // the user's own
  setupDone: boolean;
  tourDone: boolean;
  /** One-rep maxes the user entered, by exercise. `set` is the recent set it was worked out from. */
  maxes: Record<string, MaxEntry>;
  checklistHidden: boolean;
  /** Meals that show up every day from `since` on, until a day's slot is changed. */
  usual: Partial<Record<WindowId, { since: string; foods: Record<string, string[]> }>>;
  /** Optional: record how much of each food was eaten. Off by default. */
  trackAmounts: boolean;
  portionSize: PortionSize;
  /** Store sections: the order the user walks them, and items they moved. */
  aisles: Aisles;
  /** Where the grocery list goes in one tap. */
  sendTo: SendTo;
}

export interface WeekData {
  /** null until the week is edited; until then it is derived from the template. */
  sessions: Session[] | null;
  picks: Record<string, DayPicks>;
  taken: Record<string, string[]>; // date -> dose keys
  grocery: string[]; // checked shopping item keys
}

export interface AppState {
  core: CoreData;
  weeks: Record<string, WeekData>; // keyed by Monday's date
}

/* ---------- lifting ---------- */
export type Muscle = "chest" | "back" | "delts" | "quads" | "hams" | "glutes" | "biceps" | "triceps" | "calves" | "abs";
export type Pattern =
  | "reset" | "jump" | "throw" | "squat" | "hinge" | "split" | "hinge1" | "lateral" | "hpush" | "hpull" | "vpush" | "vpull"
  | "hamcurl" | "calves" | "sidedelt" | "reardelt" | "biceps" | "triceps" | "carry" | "core" | "cond";
export type Block = "prep" | "power" | "main" | "secondary" | "accessory" | "core" | "cond";
export type Equipment = "gym" | "db" | "bw";
export type Limit = "back" | "knee" | "shoulder" | "hip";
export type Unit = "reps" | "sec" | "yd" | "breaths";

export interface Exercise {
  id: string; name: string; pattern: Pattern; equipment: Equipment; level: 1 | 2 | 3; minReps: number;
  stress: Limit[]; unit: Unit; perSide?: boolean; muscles: Partial<Record<Muscle, number>>; custom?: boolean;
}
export interface MaxEntry { w: number; date: string; set?: { w: number; r: number } }
export interface SetLog { w?: number; r?: number; done?: boolean }
export interface LiftItem {
  id: string; ex: string; block: Block;
  sets: number; lo: number; hi: number;
  left?: number; // reps left in the tank
  rest: number; // seconds
  log?: SetLog[];
  /** Brought over from an unfinished workout: that session, exercise and day. The original is never changed. */
  from?: { s: string; i: string; date: string };
}

/* ---------- profile + program ---------- */
export type GoalId = "shape" | "strength" | "muscle" | "endurance" | "hybrid" | "foundation" | "event";
export type EventId = "5k" | "10k" | "half" | "marathon" | "hyrox" | "obstacle" | "military" | "ruck" | "meet";
export type Experience = "new" | "returning" | "regular" | "advanced";
export type BlockKind = "foundation" | "build" | "strength" | "peak" | "support" | "taper";

export interface Profile {
  goal: GoalId; event?: EventId; eventDate?: string;
  sex: "male" | "female"; age: number; heightIn: number; weightLb: number; bodyFat?: number;
  experience: Experience; longestRun: number; easyPace: string;
  days: number[]; longDay: number; lifts: number; runs: number; time: TimeSlot; doubles: boolean; minutes: number; mobility: boolean;
  equipment: Equipment; limits: Limit[];
}
export interface BodyEntry { date: string; weightLb: number; bodyFat?: number }

export interface LiftDay { name: string; type: LiftType; items: LiftItem[] }
export interface TrainingBlock { kind: BlockKind; weeks: number; deload: boolean; days: LiftDay[] }
export interface RunWeek { long: number; medium: number; easy: number; speed: number }
export type LayoutSlot = { dow: number; time: TimeSlot } & ({ kind: "run"; run: RunType } | { kind: "lift"; day: number } | { kind: "mobility" });
export interface Program {
  id: string; goal: GoalId; event?: EventId; eventDate?: string;
  start: string; // Monday
  blocks: TrainingBlock[]; layout: LayoutSlot[]; runs: RunWeek[]; notes: string[];
}
