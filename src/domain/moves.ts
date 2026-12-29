/**
 * Exercise demos. Each move is two or more poses that the app draws and blends between (see ui/figure.tsx).
 * Side view faces right, floor at y=170. Front view is centred on x=100. Numbers are drawing units.
 */
export type Pt = [number, number];
export interface Pose {
  hip: Pt; lean?: number; sh?: Pt; arch?: number;
  an?: Pt; af?: Pt; kn?: Pt; kf?: Pt; ha?: Pt; el?: Pt; hf?: Pt; ef?: Pt; // n = near side, f = far side
  toe?: Pt; ball?: Pt;
}
export type Part = "to" | "th" | "tf" | "sh" | "ua" | "fa";
export type Gear = "backbar" | "plate" | "plate21" | "db" | "db1" | "dbv" | "kb" | "ball" | "hipbar" | "hipdb" | "backplate" | "belt" | "elbar" | "bag" | "wheel" | "handle" | "dot" | "footdb" | "footplate" | "backpad" | "barF" | "band2" | "rope";
export interface Move {
  p: Pose[]; hot: Part[]; gear?: Gear; front?: boolean; tall?: boolean; feet?: "flat" | "lying" | "toe"; rear?: boolean;
  /** Restart from the first pose instead of moving back through them. */
  once?: boolean; props?: number[][]; cable?: Pt; pole?: Pt; fast?: boolean;
}

const up = { an: [90, 162] as Pt, hip: [89, 76.5] as Pt, lean: 4 };
const at = (h: Pt, lean: number): Pt => [h[0] + 52 * Math.sin((lean * Math.PI) / 180), h[1] - 52 * Math.cos((lean * Math.PI) / 180)];
const plus = (a: Pt, x: number, y: number): Pt => [a[0] + x, a[1] + y];
/** Same pose with the hands (and elbows) placed relative to the shoulder. */
const hold = (p: Pose, ha: Pt, el?: Pt): Pose => { const s = p.sh ?? at(p.hip, p.lean ?? 0); return { ...p, ha: plus(s, ...ha), ...(el ? { el: plus(s, ...el) } : {}) }; };
const all = (ps: Pose[], ha: Pt, el?: Pt) => ps.map((p) => hold(p, ha, el));

const HANG: [Pt, Pt] = [[1, 56], [-3, 29]];
const RACK: [Pt, Pt] = [[12, 1], [19, 23]];
const GOB: [Pt, Pt] = [[20, 20], [4, 29]];
const squatLow: Pose = { an: [90, 162], hip: [64, 126], lean: 38 };
const squatUpright: Pose = { an: [90, 162], hip: [66, 126], lean: 24 };
const sq = (ha: Pt, el?: Pt) => all([up, squatUpright], ha, el);
const hinge: Pose = { an: [90, 162], hip: [64, 88], lean: 72 };
const split: Pose[] = [{ an: [124, 162], af: [48, 158], hip: [90, 84], lean: 5 }, { an: [124, 162], af: [48, 158], hip: [88, 120], lean: 8 }];
const lunge: Pose[] = [{ an: [120, 162], af: [112, 161], hip: [117, 77], lean: 3 }, { an: [120, 162], af: [44, 158], hip: [84, 120], lean: 10 }];
const kneel: Pose = { kn: [126, 120], an: [126, 162], kf: [76, 165], af: [38, 166], hip: [84, 121], lean: 2 };
const seat: Pose = { hip: [78, 122], lean: -4, kn: [121, 120], an: [123, 162] };
const SEAT = [[60, 134, 104, 134, 8], [82, 138, 82, 168, 6]];
const BACKREST = [[60, 128, 56, 66, 8]];
const flat: Pose = { an: [152, 162], hip: [114, 111], sh: [63, 110] };
const BENCH = [[38, 124, 122, 124, 8], [49, 128, 49, 168, 6], [111, 128, 111, 168, 6]];
const inc: Pose = { an: [144, 162], hip: [104, 126], lean: -45 };
const INCL = [[94, 134, 52, 92, 8], [98, 140, 124, 140, 8], [84, 126, 84, 168, 6]];
const pushTop: Pose = { an: [13, 158], hip: [93, 128], sh: [142, 110], ha: [142, 164] };
const pushLow: Pose = { an: [13, 158], hip: [98, 152], sh: [150, 148], ha: [142, 164], el: [121, 141] };
const bridge: Pose[] = [{ an: [140, 162], hip: [102, 158], sh: [50, 158], el: [74, 164], ha: [100, 165] }, { an: [140, 162], hip: [98, 134], sh: [50, 157], el: [74, 164], ha: [100, 165] }];
const thrust: Pose[] = [{ an: [138, 162], hip: [92, 148], sh: [47, 119] }, { an: [138, 162], hip: [99, 118], sh: [47, 118] }];
const TBENCH = [[12, 131, 46, 131, 8], [18, 135, 18, 168, 6], [40, 135, 40, 168, 6]];
const hang: Pose = { ha: [100, -34], sh: [100, 23.6], hip: [100, 75], kn: [103, 117], an: [94, 157] };
const pulled: Pose = { ha: [100, -34], el: [114, -11], sh: [92, -14], hip: [94, 38], kn: [102, 81], an: [82, 117] };
const RIG = [[100, -36, 156, -36, 6], [156, -36, 156, 168, 6]];
const allFours: Pose = { ha: [140, 166], sh: [138, 110], hip: [88, 118], kn: [88, 162], an: [48, 165] };
const row: Pose = { an: [44, 162], hip: [70, 91], lean: 52, el: [112, 88], ha: [112, 115] };
const ROWPAD = [[82, 95, 124, 61, 8], [104, 79, 104, 168, 6], [84, 168, 126, 168, 6]];
const walk: Pose[] = [{ an: [112, 162], af: [64, 157], hip: [90, 81], lean: 4 }, { an: [64, 157], af: [112, 162], hip: [90, 81], lean: 4 }];
const elbow: Pt = [95, 55];
const curl: Pose[] = [{ ...up, el: elbow, ha: [100, 82] }, { ...up, el: [97, 54], ha: [113, 31] }];
const plankP: Pose = { an: [4, 158], hip: [90, 143], sh: [141, 134], el: [141, 164], ha: [166, 166] };
const crouch: Pose = { an: [90, 162], hip: [68, 108], lean: 42 };
const calf = (x: Partial<Pose> = {}): Pose[] => [{ ...up, toe: [105, 166], ...x }, { ...up, an: [92, 151], hip: [92, 65], toe: [105, 166], ...x }];
const RAISE = [[96, 168, 122, 168, 7]];
// Front view
const F: Pose = { hip: [100, 76.4], sh: [100, 26], an: [112, 162], af: [88, 162] };
const fa = (x: number, y: number, ex: number, ey: number): Partial<Pose> => ({ ha: [100 + x, y], hf: [100 - x, y], el: [100 + ex, ey], ef: [100 - ex, ey] });
const FHANG = fa(23, 84, 22, 56), FOUT = fa(74, 30, 46, 27);
const latLunge: Pose = { hip: [122, 118], sh: [126, 68], an: [146, 162], af: [52, 162], kn: [152, 121], kf: [87, 140] };
const LATTOP: Pose = { hip: [100, 82], sh: [100, 31], an: [134, 162], af: [66, 162], kn: [117, 122], kf: [83, 122] };

const M: Record<string, Move> = {
  // Reset
  "90-90-hip-lift-breathing": { p: [{ hip: [112, 157], sh: [61, 158], kn: [112, 114], an: [152, 114], el: [80, 164], ha: [106, 165] }, { hip: [110, 147], sh: [61, 157], kn: [114, 105], an: [152, 112], el: [80, 164], ha: [106, 165] }], hot: ["th"], feet: "lying", props: [[164, 84, 164, 168, 6]] },
  "dead-bug": { p: [{ hip: [112, 157], sh: [61, 157], kn: [112, 114], an: [153, 114], kf: [112, 114], af: [153, 114], el: [62, 128], ha: [62, 101], ef: [62, 128], hf: [62, 101] }, { hip: [112, 157], sh: [61, 157], kn: [153, 143], an: [193, 149], kf: [112, 114], af: [153, 114], el: [62, 128], ha: [62, 101], ef: [33, 148], hf: [8, 151] }], hot: ["to"], feet: "lying" },
  "all-fours-belly-lift": { p: [allFours, { ...allFours, arch: -20 }], hot: ["to"], feet: "toe" },
  "half-kneeling-hip-flexor-stretch": { p: [hold(kneel, [14, 40]), hold({ ...kneel, hip: [97, 125], kn: [134, 122] }, [14, 40])], hot: ["tf"] },
  "bear-hold-breathing": { p: [{ ...allFours, kn: [90, 162], an: [54, 160] }, { ...allFours, hip: [88, 112], kn: [94, 152], an: [54, 158] }], hot: ["to"], feet: "toe" },
  "dead-hang": { p: [hang, { ...hang, arch: -4 }], hot: ["ua", "fa"], tall: true, gear: "dot", props: RIG },
  "deep-squat-breathing": { p: [hold({ ...squatUpright, hip: [64, 134], lean: 34 }, [40, 30]), hold({ ...squatUpright, hip: [64, 134], lean: 36, arch: -14 }, [40, 32])], hot: ["to"] },
  // Jump
  "box-jump": { p: [{ ...hold(crouch, [-30, 40]), an: [70, 162], hip: [48, 108], sh: [83, 69] }, { an: [108, 108], hip: [92, 50], lean: 28, ha: [146, 0] }, hold({ an: [148, 118], hip: [128, 66], lean: 34 }, [40, 22])], hot: ["th"], once: true, tall: true, fast: true, props: [[124, 130, 184, 130, 8], [128, 134, 128, 168, 8], [180, 134, 180, 168, 8]] },
  "kettlebell-swing": { p: [{ an: [90, 162], hip: [66, 92], lean: 62, ha: [78, 110] }, { ...up, ha: [149, 32] }], hot: ["th", "to"], gear: "kb", fast: true },
  "broad-jump": { p: [{ an: [38, 162], hip: [16, 108], lean: 42, ha: [20, 104] }, { an: [80, 136], hip: [90, 62], lean: 24, ha: [150, -20] }, hold({ an: [164, 162], hip: [138, 112], lean: 40 }, [38, 26])], hot: ["th"], once: true, tall: true, fast: true },
  "dumbbell-squat-jump": { p: [hold(crouch, ...HANG), hold({ an: [90, 142], hip: [90, 57], lean: 3 }, ...HANG)], hot: ["th"], gear: "db", tall: true, fast: true },
  "lateral-bound": { p: [{ hip: [62, 100], sh: [70, 50], an: [92, 142], kn: [90, 104], af: [48, 162], kf: [42, 126], ...{ ha: [104, 76], hf: [36, 84] } }, { hip: [100, 72], sh: [100, 21], an: [136, 142], af: [60, 142], ha: [140, 46], hf: [60, 46] }, { hip: [138, 100], sh: [130, 50], an: [152, 162], kn: [158, 126], af: [108, 142], kf: [110, 104], ha: [164, 84], hf: [96, 76] }], hot: ["th", "tf"], front: true, fast: true },
  "pogo-hops": { p: [hold({ ...up, hip: [87, 79] }, [16, 44]), hold({ an: [90, 146], hip: [89, 61], lean: 4, toe: [101, 157] }, [16, 44])], hot: ["sh"], fast: true, tall: true },
  // Throw
  "med-ball-chest-pass": { p: [{ ...up, hip: [86, 80], lean: 6, ha: [110, 48], ball: [119, 46] }, { ...up, hip: [90, 78], lean: 10, ha: [150, 34], ball: [161, 33] }, { ...up, hip: [90, 78], lean: 10, ha: [150, 34], ball: [204, 36] }], hot: ["ua", "to"], gear: "ball", once: true, fast: true },
  "med-ball-slam": { p: [{ ...up, ha: [104, -31], ball: [105, -40] }, { an: [90, 162], hip: [66, 98], lean: 58, ha: [122, 124], ball: [126, 158] }], hot: ["to"], gear: "ball", tall: true, fast: true },
  "explosive-push-up": { p: [pushTop, pushLow, { ...pushTop, sh: [141, 98], hip: [92, 122], ha: [144, 152] }], hot: ["ua", "to"], feet: "toe", fast: true },
  "dumbbell-push-press": { p: [hold({ an: [90, 162], hip: [85, 87], lean: 4 }, [14, 0], [16, 26]), { ...up, ha: [95, -32] }], hot: ["ua", "th"], gear: "db", tall: true, fast: true },
  // Squat
  "back-squat": { p: [up, squatLow], hot: ["th"], gear: "backbar" },
  "safety-bar-squat": { p: [up as Pose, { ...squatLow, lean: 32 }].map((p) => hold(p, [20, 8], [8, 27])), hot: ["th"], gear: "backbar" },
  "front-squat": { p: sq([13, -3], [27, 10]), hot: ["th"], gear: "plate" },
  "goblet-squat": { p: sq(...GOB), hot: ["th"], gear: "dbv" },
  "leg-press": { p: [{ hip: [72, 140], sh: [32, 107], an: [108, 110], ha: [66, 146] }, { hip: [72, 140], sh: [32, 107], an: [133, 82], ha: [66, 146] }], hot: ["th"], feet: "lying", gear: "footplate", props: [[62, 152, 18, 116, 8], [62, 152, 88, 152, 8], [70, 154, 70, 168, 6]] },
  "hack-squat": { p: ([{ an: [112, 162], hip: [82, 83], lean: -18 }, { an: [112, 162], hip: [68, 128], lean: -18 }] as Pose[]).map((p) => hold(p, [16, 6], [12, 28])), hot: ["th"], gear: "backpad" },
  "belt-squat": { p: sq([44, 26]), hot: ["th"], gear: "belt" },
  "zercher-squat": { p: sq([28, 8], [12, 27]), hot: ["th"], gear: "elbar" },
  "heels-elevated-goblet-squat": { p: sq(...GOB).map((p) => ({ ...p, an: [90, 157] as Pt, toe: [105, 166] as Pt })), hot: ["th"], gear: "dbv", props: [[82, 167, 91, 167, 8]] },
  "dumbbell-front-squat": { p: sq(...RACK), hot: ["th"], gear: "db" },
  "tempo-bodyweight-squat": { p: sq([52, 14]), hot: ["th"] },
  // Hinge
  "conventional-deadlift": { p: [{ an: [90, 162], hip: [60, 114], lean: 60, ha: [103, 146] }, { ...up, ha: [99, 82] }], hot: ["th", "to"], gear: "plate21" },
  "trap-bar-deadlift": { p: [{ an: [90, 162], hip: [62, 118], lean: 46, ha: [97, 138] }, { ...up, ha: [94, 82] }], hot: ["th", "to"], gear: "plate21" },
  "romanian-deadlift": { p: [{ ...up, ha: [98, 82] }, { ...hinge, ha: [101, 125] }], hot: ["th", "to"], gear: "plate" },
  "dumbbell-romanian-deadlift": { p: [{ ...up, ha: [98, 82] }, { ...hinge, ha: [104, 126] }], hot: ["th", "to"], gear: "db" },
  "cable-pull-through": { p: [{ an: [90, 162], hip: [62, 90], lean: 66, ha: [74, 116] }, { ...up, ha: [101, 82] }], hot: ["th"], cable: [4, 160], gear: "handle", props: [[2, 90, 2, 168, 6]] },
  "sumo-deadlift": { p: [{ hip: [100, 116], sh: [100, 72], an: [142, 162], af: [58, 162], kn: [140, 122], kf: [60, 122], ...fa(14, 128, 15, 100) }, { hip: [100, 88], sh: [100, 37], an: [142, 162], af: [58, 162], kn: [124, 126], kf: [76, 126], ...fa(14, 94, 17, 66) }], hot: ["th", "tf"], front: true, gear: "barF" },
  "45-degree-back-extension": { p: [hold({ an: [44, 150], hip: [96, 92], sh: [126, 134] }, [-4, -24], [16, -14]), hold({ an: [44, 150], hip: [96, 92], sh: [131, 54] }, [4, 24], [16, 14])], hot: ["to", "th"], props: [[82, 116, 104, 100, 10], [92, 108, 92, 168, 6], [30, 160, 56, 166, 6], [40, 168, 120, 168, 6]] },
  "hip-thrust": { p: thrust.map((p) => ({ ...p, ha: plus(p.hip, -6, -16) })), hot: ["th", "to"], gear: "hipbar", props: TBENCH },
  "dumbbell-hip-thrust": { p: thrust.map((p) => ({ ...p, ha: plus(p.hip, -10, -14) })), hot: ["th", "to"], gear: "hipdb", props: TBENCH },
  "glute-bridge": { p: bridge, hot: ["th", "to"] },
  // Split
  "rear-foot-elevated-split-squat": { p: all([{ an: [122, 162], af: [40, 122], hip: [102, 80], lean: 8 }, { an: [122, 162], af: [40, 122], hip: [86, 126], lean: 16 }], ...HANG), hot: ["th"], gear: "db", rear: true, props: [[14, 134, 50, 134, 8], [19, 138, 19, 168, 5], [44, 138, 44, 168, 5]] },
  "front-foot-elevated-split-squat": { p: all(split.map((p) => ({ ...p, an: [124, 150] as Pt, hip: plus(p.hip, 0, p.hip[1] < 100 ? 0 : -2) })), ...HANG), hot: ["th"], gear: "db", rear: true, props: [[112, 164, 150, 164, 11]] },
  "reverse-lunge": { p: all(lunge, ...HANG), hot: ["th"], gear: "db", rear: true },
  "walking-lunge": { p: all([{ an: [64, 157], af: [70, 162], hip: [72, 78], lean: 3 }, { an: [128, 162], af: [52, 158], hip: [92, 120], lean: 8 }, { an: [128, 162], af: [122, 157], hip: [126, 77], lean: 3 }], ...HANG), hot: ["th"], gear: "db", rear: true, once: true },
  "step-up": { p: all([{ an: [130, 122], af: [86, 162], hip: [92, 78], lean: 12 }, { an: [130, 122], af: [122, 120], hip: [128, 37], lean: 3 }], ...HANG), hot: ["th"], gear: "db", tall: true, props: [[116, 134, 170, 134, 8], [120, 138, 120, 168, 8], [166, 138, 166, 168, 8]] },
  "barbell-split-squat": { p: split, hot: ["th"], gear: "backbar", rear: true },
  "bodyweight-split-squat": { p: all(split, [14, 42]), hot: ["th"], rear: true },
  // Single-leg hinge
  "staggered-stance-romanian-deadlift": { p: [{ ...up, af: [66, 158], ha: [97, 82] }, { ...hinge, af: [66, 158], ha: [108, 128] }], hot: ["th", "to"], gear: "db", rear: true },
  "single-leg-romanian-deadlift": { p: [{ ...up, af: [78, 156], ha: [97, 82] }, { an: [90, 162], hip: [80, 82], lean: 74, kf: [40, 87], af: [4, 95], ha: [127, 124] }], hot: ["th", "to"], gear: "db", rear: true },
  "landmine-single-leg-deadlift": { p: [{ ...up, af: [78, 156], ha: [102, 82] }, { an: [90, 162], hip: [80, 82], lean: 74, kf: [40, 87], af: [4, 95], ha: [132, 124] }], hot: ["th", "to"], pole: [202, 164], rear: true },
  "single-leg-hip-thrust": { p: thrust.map((p) => ({ ...p, kf: plus(p.hip, 14, -41), af: plus(p.hip, 48, -22), ha: plus(p.hip, -8, -11) })), hot: ["th", "to"], props: TBENCH },
  "kickstand-hip-thrust": { p: thrust.map((p) => ({ ...p, af: [166, 160], ha: plus(p.hip, -6, -16) })), hot: ["th", "to"], gear: "hipbar", props: TBENCH },
  // Side to side
  "lateral-lunge": { p: [{ ...LATTOP, ...fa(8, 74, 26, 54) }, { ...latLunge, ha: [132, 108], hf: [120, 108], el: [150, 90], ef: [104, 90] }], hot: ["th"], front: true, gear: "dbv" },
  "lateral-step-up": { p: [{ hip: [106, 86], sh: [106, 35], an: [134, 132], kn: [138, 92], af: [82, 162], ha: [130, 92], hf: [82, 92] }, { hip: [130, 47], sh: [130, -4], an: [136, 132], af: [112, 128], kf: [112, 88], ha: [154, 53], hf: [106, 53] }], hot: ["th"], front: true, tall: true, gear: "db", props: [[116, 144, 164, 144, 8], [120, 148, 120, 168, 8], [160, 148, 160, 168, 8]] },
  "landmine-lateral-squat": { p: [{ ...LATTOP, ...fa(6, 56, 26, 54) }, { ...latLunge, ha: [130, 92], hf: [120, 92], el: [150, 88], ef: [104, 88] }], hot: ["th"], front: true, gear: "ball" },
  "cable-hip-abduction": { p: [{ ...F, ha: [122, 82], hf: [80, 82], an: [108, 156] }, { ...F, sh: [97, 27], ha: [119, 82], hf: [76, 82], kn: [122, 115], an: [146, 148] }], hot: ["th"], front: true, cable: [2, 160], gear: "footplate", props: [[0, 60, 0, 168, 6]] },
  "copenhagen-plank": { p: [{ an: [18, 122], af: [30, 160], kf: [62, 160], hip: [95, 150], sh: [146, 136], el: [146, 164], ha: [166, 166], hf: [112, 128] }, { an: [18, 122], af: [22, 146], kf: [58, 140], hip: [96, 128], sh: [146, 134], el: [146, 164], ha: [166, 166], hf: [112, 118] }], hot: ["th", "to"], feet: "lying", props: [[4, 134, 50, 134, 8], [10, 138, 10, 168, 5], [44, 138, 44, 168, 5]] },
  "side-lying-hip-raise": { p: [{ kn: [66, 164], an: [28, 164], hip: [104, 158], sh: [148, 134], el: [148, 164], ha: [168, 166], hf: [114, 140] }, { kn: [66, 164], an: [28, 164], hip: [98, 136], sh: [147, 133], el: [148, 164], ha: [168, 166], hf: [112, 122] }], hot: ["th", "to"], feet: "lying" },
  // Horizontal push
  "barbell-bench-press": { p: [{ ...flat, el: [66, 81], ha: [66, 53] }, { ...flat, el: [84, 128], ha: [82, 98] }], hot: ["ua", "to"], gear: "plate", props: BENCH },
  "dumbbell-bench-press": { p: [{ ...flat, el: [66, 81], ha: [66, 53] }, { ...flat, el: [82, 130], ha: [78, 100] }], hot: ["ua", "to"], gear: "db", props: BENCH },
  "close-grip-bench-press": { p: [{ ...flat, el: [68, 81], ha: [68, 53] }, { ...flat, el: [92, 124], ha: [88, 97] }], hot: ["ua"], gear: "plate", props: BENCH },
  "incline-dumbbell-press": { p: [{ ...inc, el: [70, 60], ha: [71, 32] }, { ...inc, el: [86, 112], ha: [88, 82] }], hot: ["ua", "to"], gear: "db", props: INCL },
  "incline-barbell-press": { p: [{ ...inc, el: [70, 60], ha: [71, 32] }, { ...inc, el: [86, 110], ha: [88, 78] }], hot: ["ua", "to"], gear: "plate", props: INCL },
  "weighted-push-up": { p: [pushTop, pushLow], hot: ["ua", "to"], feet: "toe", gear: "backplate" },
  "push-up": { p: [pushTop, pushLow], hot: ["ua", "to"], feet: "toe" },
  "close-grip-push-up": { p: [pushTop, { ...pushLow, el: [124, 148] }], hot: ["ua"], feet: "toe" },
  "hand-release-push-up": { p: [pushTop, { ...pushLow, hip: [98, 157], sh: [150, 157], el: [122, 148] }, { ...pushLow, hip: [98, 157], sh: [150, 157], el: [122, 140], ha: [140, 152] }], hot: ["ua", "to"], feet: "toe" },
  "machine-chest-press": { p: [{ ...seat, el: [62, 98], ha: [90, 84] }, { ...seat, ha: [130, 80] }], hot: ["ua", "to"], gear: "handle", props: [...SEAT, ...BACKREST] },
  "single-arm-cable-press": { p: [{ an: [112, 162], af: [58, 158], hip: [88, 80], lean: 8, el: [70, 46], ha: [98, 42], hf: [108, 74] }, { an: [112, 162], af: [58, 158], hip: [88, 80], lean: 8, ha: [152, 36], hf: [108, 74] }], hot: ["ua", "to"], cable: [2, 44], gear: "handle", rear: true, props: [[0, -4, 0, 168, 6]] },
  "cable-fly": { p: [{ ...F, ...fa(68, 34, 44, 40) }, { ...F, ...fa(6, 62, 32, 54) }], hot: ["to", "ua"], front: true, cable: [198, 0], gear: "handle", props: [[200, -4, 200, 168, 6], [0, -4, 0, 168, 6]] },
  // Horizontal pull
  "chest-supported-row": { p: [row, { ...row, el: [83, 55], ha: [90, 83] }], hot: ["to", "ua"], gear: "db", props: ROWPAD },
  "chest-supported-dumbbell-row": { p: [row, { ...row, el: [83, 55], ha: [90, 83] }], hot: ["to", "ua"], gear: "db", props: ROWPAD },
  "single-arm-dumbbell-row": { p: [{ an: [66, 162], hip: [66, 88], lean: 74, ha: [114, 130], hf: [136, 121] }, { an: [66, 162], hip: [66, 88], lean: 74, el: [86, 62], ha: [90, 91], hf: [136, 121] }], hot: ["to", "ua"], gear: "db1", props: [[118, 130, 182, 130, 8], [126, 134, 126, 168, 6], [174, 134, 174, 168, 6]] },
  "seated-cable-row": { p: [{ hip: [56, 138], lean: 10, kn: [96, 120], an: [134, 142], ha: [120, 100] }, { hip: [56, 138], lean: 0, kn: [96, 120], an: [134, 142], el: [38, 110], ha: [66, 112] }], hot: ["to", "ua"], feet: "lying", cable: [200, 112], gear: "handle", props: [[36, 151, 104, 151, 8], [70, 154, 70, 168, 6], [148, 122, 148, 160, 6], [202, 60, 202, 168, 6]] },
  "barbell-row": { p: [{ an: [90, 162], hip: [62, 90], lean: 62, ha: [107, 122] }, { an: [90, 162], hip: [62, 90], lean: 62, el: [80, 58], ha: [86, 87] }], hot: ["to", "ua"], gear: "plate" },
  "pendlay-row": { p: [{ an: [90, 162], hip: [58, 102], lean: 76, ha: [107, 147] }, { an: [90, 162], hip: [58, 102], lean: 76, el: [80, 78], ha: [92, 105] }], hot: ["to", "ua"], gear: "plate21" },
  "staggered-stance-cable-row": { p: [{ an: [116, 162], af: [60, 158], hip: [88, 81], lean: 6, ha: [150, 48], hf: [106, 76] }, { an: [116, 162], af: [60, 158], hip: [88, 81], lean: 0, el: [66, 50], ha: [94, 58], hf: [106, 76] }], hot: ["to", "ua"], cable: [200, 60], gear: "handle", rear: true, props: [[202, -4, 202, 168, 6]] },
  "inverted-row": { p: [{ an: [190, 160], hip: [108, 146], sh: [57, 138], ha: [62, 82] }, { an: [190, 160], hip: [116, 119], sh: [70, 97], el: [46, 107], ha: [62, 82] }], hot: ["to", "ua"], feet: "lying", gear: "dot", props: [[62, 82, 62, 168, 5]] },
  // Vertical push
  "standing-overhead-press": { p: [{ ...up, el: [107, 50], ha: [106, 22] }, { ...up, ha: [95, -32] }], hot: ["ua"], gear: "plate", tall: true },
  "push-press": { p: [hold({ an: [90, 162], hip: [85, 87], lean: 3 }, [13, -3], [16, 25]), { ...up, ha: [95, -32] }], hot: ["ua", "th"], gear: "plate", tall: true, fast: true },
  "half-kneeling-landmine-press": { p: [{ ...kneel, el: [94, 98], ha: [110, 74] }, { ...kneel, lean: 6, ha: [132, 32] }], hot: ["ua"], pole: [202, 164] },
  "half-kneeling-dumbbell-press": { p: [{ ...kneel, el: [100, 94], ha: [100, 66], hf: [98, 110] }, { ...kneel, ha: [88, 13], hf: [98, 110] }], hot: ["ua"], gear: "db1", tall: true },
  "seated-dumbbell-press": { p: [{ ...seat, el: [88, 95], ha: [90, 66] }, { ...seat, ha: [77, 13] }], hot: ["ua"], gear: "db", tall: true, props: [...SEAT, ...BACKREST] },
  "arnold-press": { p: [{ ...seat, el: [96, 90], ha: [96, 62] }, { ...seat, ha: [77, 13] }], hot: ["ua"], gear: "db", tall: true, props: [...SEAT, ...BACKREST] },
  "pike-push-up": { p: [{ an: [60, 159], hip: [84, 77], sh: [113, 119], ha: [144, 166] }, { an: [60, 159], hip: [96, 84], sh: [128, 125], el: [118, 152], ha: [144, 166] }], hot: ["ua"], feet: "toe" },
  // Vertical pull
  "pull-up": { p: [hang, pulled], hot: ["ua", "to"], gear: "dot", tall: true, props: RIG },
  "chin-up": { p: [hang, { ...pulled, el: [118, -14] }], hot: ["ua", "to"], gear: "dot", tall: true, props: RIG },
  "weighted-pull-up": { p: [hang, pulled], hot: ["ua", "to"], gear: "belt", tall: true, props: RIG },
  "lat-pulldown": { p: [{ ...seat, ha: [94, 18] }, { ...seat, lean: -12, el: [74, 98], ha: [88, 72] }], hot: ["to", "ua"], cable: [96, -46], gear: "handle", tall: true, props: [...SEAT, [108, 107, 124, 107, 7], [96, -48, 160, -48, 6], [160, -48, 160, 168, 6]] },
  "neutral-grip-pulldown": { p: [{ ...seat, ha: [94, 18] }, { ...seat, lean: -12, el: [80, 98], ha: [92, 72] }], hot: ["to", "ua"], cable: [96, -46], gear: "handle", tall: true, props: [...SEAT, [108, 107, 124, 107, 7], [96, -48, 160, -48, 6], [160, -48, 160, 168, 6]] },
  "half-kneeling-single-arm-pulldown": { p: [{ ...kneel, ha: [120, 22], hf: [98, 110] }, { ...kneel, el: [80, 97], ha: [100, 80], hf: [98, 110] }], hot: ["to", "ua"], cable: [180, -44], gear: "handle", tall: true, props: [[184, -46, 184, 168, 6]] },
  "band-pulldown": { p: [{ ...kneel, ha: [118, 22] }, { ...kneel, el: [80, 97], ha: [100, 80] }], hot: ["to", "ua"], cable: [180, -44], tall: true, props: [[184, -46, 184, 168, 6]] },
  "dumbbell-pullover": { p: [{ ...flat, ha: [66, 53] }, { ...flat, el: [38, 95], ha: [14, 108] }], hot: ["to", "ua"], gear: "dbv", props: BENCH },
  // Hamstring curl
  "seated-leg-curl": { p: [{ ...seat, an: [161, 126], ha: [98, 118] }, { ...seat, an: [108, 159], ha: [98, 118] }], hot: ["th"], feet: "lying", props: [...SEAT, ...BACKREST, [106, 105, 122, 105, 7]] },
  "lying-leg-curl": { p: [{ hip: [94, 112], sh: [146, 111], kn: [51, 112], an: [10, 110], ha: [150, 134], el: [164, 124] }, { hip: [94, 112], sh: [146, 111], kn: [51, 112], an: [52, 71], ha: [150, 134], el: [164, 124] }], hot: ["th"], props: [[58, 126, 154, 126, 8], [70, 130, 70, 168, 6], [142, 130, 142, 168, 6]], feet: "lying", rear: true },
  "dumbbell-leg-curl": { p: [{ hip: [94, 112], sh: [146, 111], kn: [51, 112], an: [10, 110], ha: [150, 134], el: [164, 124] }, { hip: [94, 112], sh: [146, 111], kn: [51, 112], an: [52, 71], ha: [150, 134], el: [164, 124] }], hot: ["th"], gear: "footdb", props: [[58, 126, 154, 126, 8], [70, 130, 70, 168, 6], [142, 130, 142, 168, 6]], feet: "lying", rear: true },
  "nordic-curl": { p: [{ kn: [62, 164], an: [22, 164], hip: [63, 120], sh: [66, 68], ha: [90, 98], el: [72, 97] }, { kn: [62, 164], an: [22, 164], hip: [97, 137], sh: [138, 105], ha: [160, 142], el: [140, 135] }], hot: ["th"], feet: "toe", props: [[14, 150, 30, 150, 8]] },
  "slider-leg-curl": { p: [{ an: [182, 160], hip: [102, 150], sh: [50, 157], el: [74, 164], ha: [100, 165] }, { an: [138, 160], hip: [98, 132], sh: [50, 157], el: [74, 164], ha: [100, 165] }], hot: ["th"], feet: "lying", gear: "footplate" },
  // Calves
  "standing-calf-raise": { p: calf().map((p) => hold(p, [18, 6], [10, 28])), hot: ["sh"], tall: true, props: RAISE, gear: "backbar" },
  "seated-calf-raise": { p: [{ ...seat, kn: [121, 122], toe: [138, 166], ha: [104, 116] }, { ...seat, kn: [122, 111], an: [125, 151], toe: [138, 166], ha: [104, 108] }], hot: ["sh"], props: [...SEAT, [130, 168, 156, 168, 7]] },
  "single-leg-calf-raise": { p: calf().map((p, i) => ({ ...p, kf: [100, i ? 108 : 119], af: [70, i ? 136 : 147], ha: [97, i ? 71 : 82], hf: [142, 36] })), hot: ["sh"], tall: true, gear: "db1", props: [...RAISE, [148, 20, 148, 168, 6]] },
  "bodyweight-calf-raise": { p: calf({ ha: [142, 44] }), hot: ["sh"], tall: true, props: [[150, 0, 150, 168, 6]] },
  "tibialis-raise": { p: [{ an: [112, 162], hip: [86, 80], lean: 0, toe: [127, 166], ha: [92, 84] }, { an: [112, 162], hip: [86, 80], lean: 0, toe: [124, 151], ha: [92, 84] }], hot: ["sh"], props: [[70, 0, 70, 168, 6]] },
  // Side delts (front)
  "dumbbell-lateral-raise": { p: [{ ...F, ...FHANG }, { ...F, ...FOUT }], hot: ["ua"], front: true, gear: "db" },
  "cable-lateral-raise": { p: [{ ...F, ha: [112, 82], el: [122, 56], hf: [80, 80] }, { ...F, ha: [174, 30], el: [146, 27], hf: [80, 80] }], hot: ["ua"], front: true, cable: [2, 160], gear: "handle", props: [[0, 40, 0, 168, 6]] },
  "lean-away-lateral-raise": { p: [{ hip: [104, 80], sh: [122, 31], an: [94, 162], af: [82, 162], ha: [138, 88], hf: [80, 40] }, { hip: [104, 80], sh: [122, 31], an: [94, 162], af: [82, 162], ha: [190, 18], hf: [80, 40] }], hot: ["ua"], front: true, gear: "db1", props: [[76, -4, 76, 168, 6]] },
  "upright-row": { p: [{ ...F, ...fa(12, 84, 22, 57) }, { ...F, ...fa(12, 40, 36, 26) }], hot: ["ua"], front: true, gear: "barF" },
  "band-lateral-raise": { p: [{ ...F, ...FHANG }, { ...F, ...FOUT }], hot: ["ua"], front: true, gear: "band2", cable: [112, 168] },
  // Rear delts
  "face-pull": { p: [{ ...up, ha: [150, 16] }, { ...up, el: [72, 14], ha: [100, 4] }], hot: ["ua", "to"], cable: [200, 8], gear: "handle", tall: true, props: [[202, -30, 202, 168, 6]] },
  "rear-delt-fly": { p: [{ hip: [100, 84], sh: [100, 62], an: [114, 162], af: [86, 162], kn: [115, 122], kf: [85, 122], ...fa(12, 114, 22, 90) }, { hip: [100, 84], sh: [100, 62], an: [114, 162], af: [86, 162], kn: [115, 122], kf: [85, 122], ...fa(74, 56, 46, 62) }], hot: ["ua"], front: true, gear: "db" },
  "band-pull-apart": { p: [{ ...F, ...fa(18, 44, 30, 46) }, { ...F, ...FOUT }], hot: ["ua", "to"], front: true, gear: "band2" },
  // Arms
  "ez-bar-curl": { p: curl, hot: ["ua"], gear: "plate" },
  "hammer-curl": { p: curl, hot: ["ua", "fa"], gear: "dbv" },
  "cable-curl": { p: curl, hot: ["ua"], cable: [160, 164], gear: "handle", props: [[164, 90, 164, 168, 6]] },
  "band-curl": { p: curl, hot: ["ua"], cable: [98, 168] },
  "incline-dumbbell-curl": { p: [{ ...inc, el: [66, 118], ha: [68, 146] }, { ...inc, el: [68, 118], ha: [90, 101] }], hot: ["ua"], gear: "db", props: INCL },
  "cable-pushdown": { p: [{ ...up, el: elbow, ha: [120, 44] }, { ...up, el: elbow, ha: [105, 81] }], hot: ["ua"], cable: [130, -44], gear: "handle", tall: true, props: [[130, -46, 160, -46, 6], [160, -46, 160, 168, 6]] },
  "overhead-cable-extension": { p: [{ an: [116, 162], af: [60, 158], hip: [88, 81], lean: 14, el: [120, 8], ha: [94, -4] }, { an: [116, 162], af: [60, 158], hip: [88, 81], lean: 14, el: [122, 9], ha: [146, -6] }], hot: ["ua"], cable: [4, 10], gear: "handle", tall: true, rear: true, props: [[0, -40, 0, 168, 6]] },
  "dumbbell-skull-crusher": { p: [{ ...flat, el: [60, 81], ha: [60, 53] }, { ...flat, el: [58, 81], ha: [32, 88] }], hot: ["ua"], gear: "db", props: BENCH },
  "overhead-dumbbell-extension": { p: [{ ...seat, el: [84, 43], ha: [57, 48] }, { ...seat, el: [79, 42], ha: [79, 14] }], hot: ["ua"], gear: "dbv", tall: true, props: SEAT },
  dip: { p: [{ ha: [100, 84], sh: [98, 27], hip: [96, 79], kn: [106, 121], an: [72, 145] }, { ha: [100, 84], el: [78, 64], sh: [104, 52], hip: [84, 100], kn: [102, 140], an: [66, 160] }], hot: ["ua", "to"], props: [[62, 88, 144, 88, 6], [138, 90, 138, 168, 6]] },
  // Carry
  "farmer-s-carry": { p: all(walk, ...HANG), hot: ["fa", "to"], gear: "db" },
  "suitcase-carry": { p: walk.map((p) => ({ ...hold(p, ...HANG), hf: [112, 72] as Pt })), hot: ["fa", "to"], gear: "db1" },
  "front-rack-carry": { p: all(walk, ...RACK), hot: ["to"], gear: "db" },
  "zercher-carry": { p: all(walk, [28, 8], [12, 27]), hot: ["to"], gear: "elbar" },
  "sandbag-carry": { p: all(walk, [32, 34], [8, 29]), hot: ["to", "ua"], gear: "bag" },
  "overhead-carry": { p: all(walk, [0, -57]), hot: ["ua", "to"], gear: "db", tall: true },
  "bear-crawl": { p: [{ sh: [130, 106], hip: [80, 106], ha: [146, 163], hf: [118, 164], kn: [80, 150], an: [44, 160], kf: [102, 146], af: [68, 160] }, { sh: [130, 106], hip: [80, 106], ha: [118, 160], hf: [146, 163], kn: [102, 146], an: [68, 160], kf: [80, 150], af: [44, 160] }], hot: ["to"], feet: "toe" },
  // Core
  plank: { p: [plankP, { ...plankP, hip: [90, 141] }], hot: ["to"], feet: "toe" },
  "side-plank": { p: [{ an: [12, 162], hip: [96, 155], sh: [146, 136], el: [146, 164], ha: [166, 166], hf: [112, 144] }, { an: [12, 162], hip: [96, 143], sh: [146, 134], el: [146, 164], ha: [166, 166], hf: [112, 130] }], hot: ["to"], feet: "lying" },
  "pallof-press": { p: [{ ...hold({ ...up, hip: [87, 79] }, [18, 24], [-4, 29]) }, { ...hold({ ...up, hip: [87, 79] }, [56, 14]) }], hot: ["to"], gear: "handle" },
  "cable-chop": { p: [{ ...F, an: [122, 162], af: [78, 162], sh: [97, 27], ha: [62, 6], hf: [60, 8], el: [90, 6], ef: [68, 34] }, { ...F, an: [122, 162], af: [78, 162], sh: [104, 28], ha: [134, 72], hf: [130, 74], el: [138, 46], ef: [106, 58] }], hot: ["to"], front: true, cable: [6, -40], gear: "handle", tall: true, props: [[2, -44, 2, 168, 6]] },
  "hanging-knee-raise": { p: [hang, { ...hang, hip: [104, 73], kn: [140, 50], an: [148, 91] }], hot: ["to"], gear: "dot", tall: true, props: RIG },
  "ab-wheel-rollout": { p: [{ kn: [54, 164], an: [16, 164], hip: [60, 120], sh: [102, 94], ha: [110, 150] }, { kn: [54, 164], an: [16, 164], hip: [92, 141], sh: [141, 124], ha: [188, 154] }], hot: ["to"], feet: "toe", gear: "wheel" },
  "hollow-hold": { p: [{ hip: [112, 160], sh: [62, 152], kn: [153, 148], an: [193, 138], ha: [10, 136], arch: -4 }, { hip: [112, 160], sh: [63, 148], kn: [153, 146], an: [193, 134], ha: [13, 126], arch: -6 }], hot: ["to"], feet: "lying" },
  "reverse-crunch": { p: [{ hip: [112, 157], sh: [61, 157], kn: [114, 114], an: [154, 118], el: [80, 164], ha: [106, 165] }, { hip: [106, 138], sh: [61, 157], kn: [82, 101], an: [118, 81], el: [80, 164], ha: [106, 165], arch: -7 }], hot: ["to"], feet: "lying" },
  // Conditioning
  "ski-erg": { p: [{ ...up, lean: 8, ha: [118, -22] }, { an: [90, 162], hip: [70, 96], lean: 46, el: [92, 82], ha: [84, 108] }], hot: ["to", "ua"], cable: [150, -40], gear: "handle", tall: true, props: [[154, -44, 154, 168, 8]] },
  rower: { p: [{ hip: [84, 142], lean: 22, an: [138, 146], ha: [160, 100] }, { hip: [54, 142], lean: -18, an: [138, 146], el: [20, 104], ha: [48, 108] }], hot: ["th", "to"], feet: "lying", cable: [178, 122], gear: "handle", props: [[20, 158, 178, 158, 6], [152, 130, 152, 158, 6], [178, 118, 178, 168, 14]] },
  "assault-bike": { p: [{ hip: [72, 80], lean: 16, an: [118, 152], af: [90, 126], ha: [130, 60], hf: [112, 62] }, { hip: [72, 80], lean: 16, an: [90, 126], af: [118, 152], ha: [112, 62], hf: [130, 60] }], hot: ["th"], fast: true, gear: "handle", props: [[56, 93, 84, 93, 8], [72, 95, 90, 150, 6], [104, 140, 148, 140, 5], [122, 62, 140, 140, 5], [60, 168, 170, 168, 6]] },
  "sled-push": { p: [{ hip: [70, 98], lean: 58, an: [74, 160], af: [16, 156], ha: [150, 88] }, { hip: [70, 98], lean: 58, an: [16, 156], af: [74, 160], ha: [150, 88] }], hot: ["th", "tf"], rear: true, props: [[152, 70, 152, 162, 6], [140, 164, 200, 164, 8], [180, 128, 180, 158, 22]] },
  "sled-pull": { p: [{ hip: [66, 96], lean: -12, an: [92, 162], af: [50, 160], ha: [110, 62] }, { hip: [66, 96], lean: -12, an: [50, 160], af: [92, 162], ha: [110, 62] }], hot: ["th", "tf"], cable: [156, 158], gear: "handle", props: [[156, 164, 202, 164, 8], [180, 130, 180, 158, 22]] },
  "wall-ball": { p: [{ ...hold(squatUpright, [22, 14], [8, 30]), ball: [116, 88] }, { ...up, ha: [116, -26], ball: [122, -36] }, { ...up, ha: [116, -26], ball: [170, -48] }], hot: ["th", "ua"], gear: "ball", tall: true, once: true, fast: true, props: [[186, -50, 186, 168, 6]] },
  "burpee-broad-jump": { p: [{ an: [-8, 158], hip: [72, 130], sh: [121, 113], ha: [122, 166] }, { an: [82, 162], hip: [58, 118], lean: 50, ha: [112, 138] }, { an: [110, 136], hip: [116, 58], lean: 20, ha: [164, -18] }, hold({ an: [160, 162], hip: [136, 112], lean: 38 }, [38, 26])], hot: ["th", "to"], once: true, tall: true, fast: true },
  "jump-rope": { p: [{ ...up, el: [86, 54], ha: [106, 68] }, { an: [90, 152], hip: [89, 66], lean: 4, toe: [101, 162], el: [86, 44], ha: [106, 58] }], hot: ["sh"], gear: "rope", fast: true, tall: true },
  "mountain-climber": { p: [{ ...pushTop, an: [14, 158], kf: [126, 146], af: [88, 154] }, { ...pushTop, kn: [126, 146], an: [88, 154], af: [14, 158] }], hot: ["to"], feet: "toe", fast: true },
};

/** One plain line on how to do it. Every exercise has one, drawn or not. */
const TIPS = `90/90 Hip Lift Breathing|Feet on a wall. Tuck your hips slightly off the floor and breathe out fully
Dead Bug|Reach the opposite arm and leg. Low back stays on the floor
Side-Lying Adductor Pullback|On your side, feet on a wall. Pull the top hip back and squeeze a pad between your knees
All-Fours Belly Lift|Round your back up gently, breathe out, then breathe into your upper back
Half-Kneeling Hip Flexor Stretch|Squeeze the glute of the kneeling leg and ease your hips forward
Bear Hold Breathing|Knees an inch or two off the floor. Back flat, slow breaths
Open Book Rotation|Lie on your side with knees stacked. Open the top arm across to the floor behind you
Dead Hang|Hang from the bar with shoulders relaxed and breathe
Deep Squat Breathing|Sit in a deep squat, heels down, and breathe into your back
Box Jump|Swing, jump and land softly on your whole foot. Step down
Kettlebell Swing|Hinge back, then snap your hips. Your arms just guide the bell
Broad Jump|Jump forward as far as you can and stick the landing
Dumbbell Squat Jump|Light weights. Dip, jump, land softly, reset
Lateral Bound|Push off one leg to the side and land balanced on the other
Pogo Hops|Quick, springy hops off your ankles. Knees nearly straight
Med Ball Chest Pass|Drive the ball from your chest into the wall as hard as you can
Med Ball Rotational Throw|Stand side-on to the wall. Turn your hips first, then throw
Med Ball Slam|Reach tall, then throw the ball into the floor
Explosive Push-Up|Push up hard enough for your hands to leave the floor
Dumbbell Push Press|Small dip of the knees, then drive the weights overhead
Back Squat|Sit down between your heels, then stand up. Chest stays proud
Front Squat|Bar on the front of your shoulders, elbows high
Safety Bar Squat|Hold the handles, stay tall and sit straight down
Goblet Squat|Hold one weight at your chest and sit between your knees
Leg Press|Lower until your knees are well bent. Hips stay on the seat
Hack Squat|Back flat on the pad. Lower slowly, then drive up
Belt Squat|Weight hangs from your hips. Squat upright
Zercher Squat|Bar in the crook of your elbows, held close to your body
Heels-Elevated Goblet Squat|Heels on a small wedge or plates. Stay very upright
Dumbbell Front Squat|A dumbbell on each shoulder, elbows forward
Tempo Bodyweight Squat|Three seconds down, brief pause, stand up
Conventional Deadlift|Bar over mid-foot, back flat. Push the floor away
Trap Bar Deadlift|Stand inside the bar, chest up. Push the floor away
Romanian Deadlift|Soft knees. Push your hips back, bar close to your legs
Dumbbell Romanian Deadlift|Soft knees. Push your hips back, weights close to your legs
Hip Thrust|Shoulders on a bench. Drive your hips up and squeeze
Cable Pull-Through|Face away from the cable. Hips back, then stand tall
Sumo Deadlift|Wide stance, hands inside your knees. Push your knees out
45-Degree Back Extension|Bend at the hips, then rise until your body is straight. Don't lean back past it
Dumbbell Hip Thrust|Dumbbell on your hips, shoulders on a bench. Drive up
Glute Bridge|Shoulders on the floor. Push through your heels and lift
Rear-Foot-Elevated Split Squat|Back foot on a bench. Drop straight down
Front-Foot-Elevated Split Squat|Front foot on a low step. Drop straight down
Reverse Lunge|Step back, lower the back knee, push through the front foot
Walking Lunge|Long step, lower the back knee, step through
Step-Up|Whole foot on the box. Stand up without pushing off the floor
Barbell Split Squat|Feet split, bar on your back. Lower straight down
Bodyweight Split Squat|Feet split. Lower the back knee toward the floor
Staggered-Stance Romanian Deadlift|Most weight on the front leg. Back toes only for balance
Single-Leg Romanian Deadlift|Hinge on one leg while the other reaches back. Hips level
Landmine Single-Leg Deadlift|Hold the end of the bar. Hinge on one leg, hips level
Single-Leg Hip Thrust|Shoulders on a bench, one foot down. Drive your hips up
Kickstand Hip Thrust|One foot does the work, the other heel rests out in front
Lateral Lunge|Step wide, sit into one hip, keep the other leg straight
Lateral Step-Up|Stand beside the box and step up sideways, slow on the way down
Landmine Lateral Squat|Bar end at your chest. Sit into one hip, then the other
Cable Hip Abduction|Cable on the outside ankle. Move your leg out without leaning
Copenhagen Plank|Top leg on a bench. Lift your hips and hold
Side-Lying Hip Raise|On your elbow and knees. Lift your hips up
Barbell Bench Press|Lower to your chest, then press up. Feet stay planted
Dumbbell Bench Press|Lower beside your chest, then press up
Incline Dumbbell Press|Bench at about 30 degrees. Press straight up
Incline Barbell Press|Bench at about 30 degrees. Lower to your upper chest
Close-Grip Bench Press|Hands about shoulder width, elbows close to your body
Weighted Push-Up|Plate on your upper back. Body in one line
Machine Chest Press|Handles at mid-chest. Press without shrugging
Single-Arm Cable Press|Press forward with one arm and don't let it twist you
Hand-Release Push-Up|Chest to the floor, lift your hands, then push up
Push-Up|Body in one straight line, chest to the floor
Cable Fly|Slight bend in your elbows. Bring your hands together
Chest-Supported Row|Chest on the pad. Pull your elbows toward your hips
Single-Arm Dumbbell Row|One hand on a bench. Pull your elbow toward your hip
Seated Cable Row|Sit tall. Pull to your stomach without rocking
Barbell Row|Hinge and hold still. Pull the bar to your stomach
Staggered-Stance Cable Row|One foot forward. Pull with one arm, hips still
Chest-Supported Dumbbell Row|Chest on an incline bench. Pull your elbows back
Pendlay Row|Back flat. Every rep starts from the floor
Inverted Row|Hang under a bar, body straight. Pull your chest to it
Standing Overhead Press|Squeeze your glutes and press straight up past your face
Half-Kneeling Landmine Press|One knee down. Press the bar end up and forward
Seated Dumbbell Press|Back against the pad. Press from shoulder height
Half-Kneeling Dumbbell Press|One knee down, ribs down. Press straight up
Push Press|Small dip of the knees, then drive the bar overhead
Arnold Press|Start with palms facing you and turn them as you press
Pike Push-Up|Hips high. Lower the top of your head toward the floor
Weighted Pull-Up|Weight hangs from a belt. Pull your chin over the bar
Lat Pulldown|Pull your elbows down to your sides. Bar to upper chest
Chin-Up|Palms facing you. Pull your chin over the bar
Neutral-Grip Pulldown|Palms facing each other. Pull your elbows down
Half-Kneeling Single-Arm Pulldown|One knee down. Pull your elbow to your ribs
Pull-Up|Palms facing away. Pull your chin over the bar
Dumbbell Pullover|Lower the weight behind your head with nearly straight arms
Band Pulldown|Band fixed up high. Pull your elbows to your sides
Seated Leg Curl|Pull your heels under the seat, then return slowly
Lying Leg Curl|Hips down on the pad. Curl your heels up
Dumbbell Leg Curl|Light dumbbell held between your feet. Curl slowly
Nordic Curl|Feet held down. Lower as slowly as you can, push back up
Slider Leg Curl|Hips up. Slide your heels out, then pull them in
Standing Calf Raise|Full stretch at the bottom, pause at the top
Seated Calf Raise|Weight on your knees. Slow, full range
Single-Leg Calf Raise|One foot on a step, weight in one hand, hold on with the other
Bodyweight Calf Raise|Rise onto your toes, pause, lower slowly
Tibialis Raise|Back on a wall, heels down. Lift your toes
Cable Lateral Raise|Cable at your ankle on the far side. Raise to shoulder height
Dumbbell Lateral Raise|Raise out to the side to shoulder height, elbows soft
Lean-Away Lateral Raise|Hold a post and lean out. Raise one arm to shoulder height
Upright Row|Hands about shoulder width. Lead with your elbows, stop at chest height
Band Lateral Raise|Stand on the band. Raise to shoulder height
Face Pull|Pull the rope toward your eyes with elbows high
Rear Delt Fly|Hinge forward. Raise your arms out to the sides
Reverse Pec Deck|Chest on the pad. Sweep your arms back, elbows soft
Band Pull-Apart|Arms straight in front. Pull the band apart to your chest
Incline Dumbbell Curl|Lie back, arms hanging. Curl without moving your elbows
EZ-Bar Curl|Elbows by your sides. Curl without swinging
Hammer Curl|Palms facing each other. Elbows stay still
Cable Curl|Elbows by your sides. Curl, then lower slowly
Band Curl|Stand on the band. Curl, then lower slowly
Cable Pushdown|Elbows pinned to your sides. Straighten your arms
Overhead Cable Extension|Face away. Straighten your arms up and forward
Dumbbell Skull Crusher|Upper arms still. Lower beside your head, then straighten
Dip|Lower until your elbows are bent about 90 degrees, then press up
Overhead Dumbbell Extension|Elbows point up. Lower behind your head, then straighten
Close-Grip Push-Up|Hands under your chest, elbows close to your body
Farmer's Carry|Heavy weights at your sides. Walk tall with short steps
Suitcase Carry|Weight in one hand only. Don't lean
Front-Rack Carry|Weights at your shoulders. Walk tall, ribs down
Zercher Carry|Bar in the crook of your elbows. Walk tall
Sandbag Carry|Hug the bag to your chest and walk
Overhead Carry|Arm locked out overhead. Ribs down, slow steps
Bear Crawl|Knees just off the floor. Opposite hand and foot move together
Plank|Elbows under shoulders. Squeeze your glutes, body in one line
Pallof Press|Cable at your side. Press straight out and don't let it turn you
Hanging Knee Raise|Curl your knees toward your chest without swinging
Side Plank|Elbow under your shoulder. Hips up, body in one line
Cable Chop|Pull from high to low across your body. Turn through your upper back
Ab Wheel Rollout|Roll out only as far as you can keep your back from sagging
Hollow Hold|Low back pressed down. Arms and legs long and low
Reverse Crunch|Curl your hips off the floor toward your ribs
Ski Erg|Reach tall, then drive the handles down as you hinge
Rower|Legs, then body, then arms. Reverse it on the way back
Assault Bike|Push and pull the handles while you pedal
Sled Push|Arms braced, lean in, drive with long steps
Sled Pull|Face the sled, lean back and walk backward
Wall Ball|Squat with the ball, then stand and throw it to the target
Burpee Broad Jump|Chest to the floor, jump your feet in, then jump forward
Elliptical|Stand tall and push through your whole foot
Jump Rope|Small hops. Turn the rope with your wrists
Mountain Climber|Push-up position. Drive one knee in at a time`;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const TIP = new Map(TIPS.split("\n").map((l) => { const [n, t] = l.split("|"); return [slug(n), t] as const; }));
export const moveFor = (id: string): Move | undefined => M[id];
export const tipFor = (id: string) => TIP.get(id);
export const MOVES = M;
export const videoSearch = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do ${name} exercise form`)}`;
