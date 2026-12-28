import type { Block, Equipment, Exercise, Limit, Muscle, Pattern } from "./types";

export const PATTERN_NAMES: Record<Pattern, string> = {
  reset: "Reset / mobility", jump: "Jump", throw: "Throw", squat: "Squat", hinge: "Hinge", split: "Split stance", hinge1: "Single-leg hinge",
  lateral: "Side to side", hpush: "Horizontal push", hpull: "Horizontal pull", vpush: "Vertical push", vpull: "Vertical pull",
  hamcurl: "Hamstring curl", calves: "Calves", sidedelt: "Side delts", reardelt: "Rear delts", biceps: "Biceps", triceps: "Triceps",
  carry: "Carry", core: "Core", cond: "Conditioning",
};
export const PATTERNS = Object.keys(PATTERN_NAMES) as Pattern[];

export const BLOCK_NAMES: Record<Block, string> = {
  prep: "Prep", power: "Power", main: "Main lift", secondary: "Secondary lifts", accessory: "Accessories", core: "Core + carries", cond: "Conditioning",
};
export const BLOCKS = Object.keys(BLOCK_NAMES) as Block[];
export const blockFor = (p: Pattern): Block =>
  p === "reset" ? "prep" : p === "jump" || p === "throw" ? "power" : p === "carry" || p === "core" ? "core" : p === "cond" ? "cond"
  : ["hamcurl", "calves", "sidedelt", "reardelt", "biceps", "triceps", "lateral"].includes(p) ? "accessory" : "secondary";

/** What a hard set trains. 1 = direct, 0.5 = indirect. */
const M: Partial<Record<Pattern, Partial<Record<Muscle, number>>>> = {
  squat: { quads: 1, glutes: 0.5 }, split: { quads: 1, glutes: 0.5 }, lateral: { glutes: 1, quads: 0.5 },
  hinge: { hams: 1, glutes: 0.5 }, hinge1: { hams: 1, glutes: 0.5 }, hamcurl: { hams: 1 }, calves: { calves: 1 },
  hpush: { chest: 1, triceps: 0.5 }, vpush: { delts: 0.5, triceps: 0.5 }, hpull: { back: 1, biceps: 0.5 }, vpull: { back: 1, biceps: 0.5 },
  sidedelt: { delts: 1 }, reardelt: { delts: 0.5 }, biceps: { biceps: 1 }, triceps: { triceps: 1 }, core: { abs: 1 },
};
const HIPS = { glutes: 1, hams: 0.5 };

const EQ: Record<string, Equipment> = { g: "gym", d: "db", b: "bw" };
const LIM: Record<string, Limit> = { b: "back", k: "knee", s: "shoulder", h: "hip" };

/**
 * One line per lift: name | equipment (g gym, d dumbbells, b bodyweight) | level 1-3 | lowest sensible reps | stresses (b low back, k knee, s shoulder, h hip) | options
 * Best first within each pattern. The planner rotates through the top of each list from block to block.
 */
const LIB: Record<Pattern, string> = {
  reset: `90/90 Hip Lift Breathing|b|1|5||breaths
Dead Bug|b|1|6||side
Side-Lying Adductor Pullback|b|1|5||breaths,side
All-Fours Belly Lift|b|1|5||breaths
Half-Kneeling Hip Flexor Stretch|b|1|30||sec,side
Bear Hold Breathing|b|1|5||breaths
Open Book Rotation|b|1|8||side
Dead Hang|g|1|20|s|sec
Deep Squat Breathing|b|1|5|k|breaths`,
  jump: `Box Jump|g|1|3|k|
Kettlebell Swing|d|2|8|b|
Broad Jump|b|1|3|k|
Dumbbell Squat Jump|d|2|3|k|
Lateral Bound|b|2|3|k|side
Pogo Hops|b|1|10||`,
  throw: `Med Ball Chest Pass|g|1|4||
Med Ball Rotational Throw|g|1|4||side
Med Ball Slam|g|1|5||
Explosive Push-Up|b|2|3|s|
Dumbbell Push Press|d|2|4|s|`,
  squat: `Back Squat|g|2|1|bkh|
Front Squat|g|2|2|k|
Safety Bar Squat|g|2|2|bk|
Goblet Squat|d|1|6||
Leg Press|g|1|5||
Hack Squat|g|2|5|k|
Belt Squat|g|1|5||
Zercher Squat|g|3|3|b|
Heels-Elevated Goblet Squat|d|1|8|k|
Dumbbell Front Squat|d|2|6|k|
Tempo Bodyweight Squat|b|1|12||`,
  hinge: `Conventional Deadlift|g|2|1|bh|
Trap Bar Deadlift|g|2|2|b|
Romanian Deadlift|g|2|5|b|
Dumbbell Romanian Deadlift|d|1|6|b|
Hip Thrust|g|1|5||hips
Cable Pull-Through|g|1|8||
Sumo Deadlift|g|3|2|bh|
45-Degree Back Extension|g|1|8||
Dumbbell Hip Thrust|d|1|8||hips
Glute Bridge|b|1|12||hips`,
  split: `Rear-Foot-Elevated Split Squat|d|2|6|kh|side
Front-Foot-Elevated Split Squat|d|1|6||side
Reverse Lunge|d|1|6||side
Walking Lunge|d|1|8|k|side
Step-Up|d|1|6||side
Barbell Split Squat|g|2|5|k|side
Bodyweight Split Squat|b|1|10||side`,
  hinge1: `Staggered-Stance Romanian Deadlift|d|1|6||side
Single-Leg Romanian Deadlift|d|2|6||side
Landmine Single-Leg Deadlift|g|2|6||side
Single-Leg Hip Thrust|b|1|8||side,hips
Kickstand Hip Thrust|g|1|8||side,hips`,
  lateral: `Lateral Lunge|d|1|8|h|side
Lateral Step-Up|d|1|8||side
Landmine Lateral Squat|g|2|8|h|side
Cable Hip Abduction|g|1|12||side
Copenhagen Plank|b|2|15||sec,side
Side-Lying Hip Raise|b|1|10||side`,
  hpush: `Barbell Bench Press|g|2|1|s|
Dumbbell Bench Press|d|1|5||
Incline Dumbbell Press|d|1|6||
Incline Barbell Press|g|2|3|s|
Close-Grip Bench Press|g|2|3||
Weighted Push-Up|g|2|6||
Machine Chest Press|g|1|6||
Single-Arm Cable Press|g|1|8||side
Hand-Release Push-Up|b|1|8||
Push-Up|b|1|8||
Cable Fly|g|1|12||`,
  hpull: `Chest-Supported Row|g|1|6||
Single-Arm Dumbbell Row|d|1|6||side
Seated Cable Row|g|1|6||
Barbell Row|g|2|5|b|
Staggered-Stance Cable Row|g|1|8||side
Chest-Supported Dumbbell Row|d|1|8||
Pendlay Row|g|3|3|b|
Inverted Row|b|1|8||`,
  vpush: `Standing Overhead Press|g|2|2|bs|
Half-Kneeling Landmine Press|g|1|6||side
Seated Dumbbell Press|d|1|6|s|
Half-Kneeling Dumbbell Press|d|1|6||side
Push Press|g|3|2|bs|
Arnold Press|d|1|8|s|
Pike Push-Up|b|2|6|s|`,
  vpull: `Weighted Pull-Up|g|2|3||
Lat Pulldown|g|1|6||
Chin-Up|b|2|4||
Neutral-Grip Pulldown|g|1|6||
Half-Kneeling Single-Arm Pulldown|g|1|8||side
Pull-Up|b|2|4||
Dumbbell Pullover|d|1|10||
Band Pulldown|b|1|12||`,
  hamcurl: `Seated Leg Curl|g|1|8||
Lying Leg Curl|g|1|8||
Dumbbell Leg Curl|d|1|10||
Nordic Curl|b|3|4|k|
Slider Leg Curl|b|1|8||`,
  calves: `Standing Calf Raise|g|1|8||
Seated Calf Raise|g|1|10||
Single-Leg Calf Raise|d|1|10||side
Bodyweight Calf Raise|b|1|15||
Tibialis Raise|b|1|15||`,
  sidedelt: `Cable Lateral Raise|g|1|10||side
Dumbbell Lateral Raise|d|1|10||
Lean-Away Lateral Raise|d|1|12||side
Upright Row|g|2|10|s|
Band Lateral Raise|b|1|15||`,
  reardelt: `Face Pull|g|1|12||
Rear Delt Fly|d|1|12||
Reverse Pec Deck|g|1|12||
Band Pull-Apart|b|1|15||`,
  biceps: `Incline Dumbbell Curl|d|1|8||
EZ-Bar Curl|g|1|8||
Hammer Curl|d|1|8||
Cable Curl|g|1|10||
Band Curl|b|1|15||`,
  triceps: `Cable Pushdown|g|1|10||
Overhead Cable Extension|g|1|10||
Dumbbell Skull Crusher|d|1|10||
Dip|g|2|5|s|
Overhead Dumbbell Extension|d|1|10||
Close-Grip Push-Up|b|1|8||`,
  carry: `Farmer's Carry|d|1|40||yd
Suitcase Carry|d|1|40||yd,side
Front-Rack Carry|d|1|40||yd
Zercher Carry|g|2|40|b|yd
Sandbag Carry|g|1|40|b|yd
Overhead Carry|d|2|30|s|yd,side
Bear Crawl|b|1|20||yd`,
  core: `Plank|b|1|30||sec
Pallof Press|g|1|10||side
Hanging Knee Raise|g|1|8||
Side Plank|b|1|20||sec,side
Cable Chop|g|1|10||side
Ab Wheel Rollout|g|2|6|b|
Hollow Hold|b|1|20||sec
Reverse Crunch|b|1|12||`,
  cond: `Ski Erg|g|1|60||sec
Rower|g|1|60||sec
Assault Bike|g|1|45||sec
Sled Push|g|1|40||yd
Sled Pull|g|1|40||yd
Wall Ball|g|1|15|k|
Burpee Broad Jump|b|1|8|k|
Elliptical|g|1|60||sec
Jump Rope|b|1|60||sec
Mountain Climber|b|1|30||sec`,
};

const slugEx = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const EXERCISES: Exercise[] = (Object.entries(LIB) as [Pattern, string][]).flatMap(([pattern, text]) =>
  text.split("\n").map((line) => {
    const [name, eq, level, min, stress, opts] = line.split("|");
    const o = (opts ?? "").split(",");
    return {
      id: slugEx(name), name, pattern, equipment: EQ[eq], level: Number(level) as 1 | 2 | 3, minReps: Number(min),
      stress: [...stress].map((c) => LIM[c]),
      unit: o.includes("sec") ? "sec" : o.includes("yd") ? "yd" : o.includes("breaths") ? "breaths" : "reps",
      perSide: o.includes("side") || undefined,
      muscles: o.includes("hips") ? HIPS : M[pattern] ?? {},
    } as Exercise;
  }),
);
const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const customExercise = (id: string, name: string, pattern: Pattern): Exercise =>
  ({ id, name, pattern, equipment: "bw", level: 1, minReps: 1, stress: [], unit: pattern === "carry" ? "yd" : pattern === "cond" ? "sec" : "reps", muscles: M[pattern] ?? {}, custom: true });
export const findExercise = (id: string, custom: Exercise[] = []): Exercise =>
  BY_ID.get(id) ?? custom.find((e) => e.id === id) ?? customExercise(id, "Removed exercise", "core");
