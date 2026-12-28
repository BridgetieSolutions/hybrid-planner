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
}

export interface Session extends SessionTargets {
  id: string;
  date: string; // YYYY-MM-DD, local
  type: SessionType;
  time: TimeSlot;
  log?: SessionLog;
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

export interface Food {
  id: string;
  name: string;
  macro: Macro;
  fav?: boolean;
  archived?: boolean; // removed from the bank, kept so old picks still have a name
  magnesiumMg?: number;
}

export interface Pick {
  foodId: string;
  eaten?: boolean;
}
/** slot key -> foods picked */
export type DayPicks = Record<string, Pick[]>;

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
}

export interface WeekData {
  /** null until the week is edited; until then it is derived from the template. */
  sessions: Session[] | null;
  picks: Record<string, DayPicks>;
  taken: Record<string, string[]>; // date -> dose keys
  grocery: string[]; // checked food ids
}

export interface AppState {
  core: CoreData;
  weeks: Record<string, WeekData>; // keyed by Monday's date
}
