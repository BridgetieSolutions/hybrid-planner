import type { DayType, DoseTime, Level, Macro, SessionType, WindowId } from "./types";

/**
 * EVERY FUELING THRESHOLD LIVES HERE. Edit values, run `npm test`, done.
 * Levels, low to high: Light, Light-Moderate, Moderate, Moderate-High, High.
 */
type Base = Partial<Record<WindowId, [Macro, Level][]>>;

export const FUEL_RULES = {
  /** What each session type counts as. "none" never triggers training-day fueling. */
  load: {
    long: "run", speed: "run", medium: "run", easy: "none",
    lower: "lift", upper: "lift", full: "lift", mobility: "none",
  } as Record<SessionType, "run" | "lift" | "none">,

  /** Starting point per day type. Carbs lean to the morning throughout. */
  base: {
    rest: {
      breakfast: [["complex", "Light-Moderate"], ["protein", "High"], ["fat", "Moderate"]],
      lunch: [["protein", "High"], ["greens", "High"], ["fat", "Moderate"]],
      dinner: [["protein", "High"], ["greens", "High"], ["fat", "Moderate"]],
    },
    run: {
      breakfast: [["complex", "High"], ["protein", "Moderate"], ["fat", "Light"]],
      lunch: [["complex", "Moderate"], ["protein", "Moderate"], ["greens", "Moderate"]],
      dinner: [["complex", "Light"], ["protein", "High"], ["greens", "Moderate"], ["fat", "Moderate"]],
    },
    lift: {
      breakfast: [["complex", "Moderate"], ["protein", "High"], ["fat", "Moderate"]],
      lunch: [["complex", "Light-Moderate"], ["protein", "High"], ["greens", "Moderate"]],
      dinner: [["protein", "High"], ["greens", "High"], ["fat", "Moderate"]],
    },
    double: {
      breakfast: [["complex", "High"], ["protein", "Moderate"], ["fat", "Light"]],
      lunch: [["complex", "Moderate"], ["protein", "Moderate"], ["greens", "Moderate"]],
      dinner: [["complex", "Light"], ["protein", "High"], ["greens", "Moderate"], ["fat", "Moderate"]],
    },
  } as Record<DayType, Base>,

  preRun: { quick: "High" as Level },

  /** Applied to the first meal after a session (raises, never lowers). */
  recovery: {
    run: { protein: "High", complex: "Moderate-High" },
    lift: { protein: "High", complex: "Moderate" },
  } as Record<"run" | "lift", { protein: Level; complex: Level }>,

  /** Afternoon lift: lunch carbs come up to this so they land before the lift. */
  preLiftLunchCarb: "Moderate" as Level,

  middayRefuel: { carb: "Moderate" as Level, protein: "Moderate" as Level },

  /** Dinner, based on TOMORROW's sessions. The highest match wins. */
  dayPrior: {
    long: { complex: "High", electrolytes: true },
    speed: { complex: "Moderate-High", electrolytes: false },
    lower: { complex: "Moderate-High", electrolytes: false },
  } as Partial<Record<SessionType, { complex: Level; electrolytes: boolean }>>,

  /** Heavy Lower the day before any of these raises a (non-blocking) flag. */
  conflicts: { lower: ["long", "speed"] } as Partial<Record<SessionType, SessionType[]>>,

  /** Used to estimate run length when only miles are known, and for "60+ min" supplements. */
  fallbackPaceMinPerMile: 9.5,
  longSessionMinutes: 60,

  /** NIH adult upper limit for magnesium from supplements, mg/day. */
  magnesiumUpperLimitMg: 350,
};

export const LEVELS: Level[] = ["Light", "Light-Moderate", "Moderate", "Moderate-High", "High"];

export const WINDOW_LABELS: Record<WindowId, string> = {
  preRun: "Pre-run", breakfast: "Breakfast", lunch: "Lunch",
  midday: "Midday refuel", afternoon: "Post-session", dinner: "Dinner",
};

export const DOSE_TIME_LABELS: Record<DoseTime, string> = {
  breakfast: "With breakfast", pre: "30–60 min pre-session", during: "During session",
  recovery: "Post-session", dinner: "With dinner", bed: "30–60 min before bed",
};
