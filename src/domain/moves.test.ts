import { describe, expect, it } from "vitest";
import { LEN, frameAt, joints } from "../ui/figure";
import { EXERCISES } from "./exercises";
import { MOVES, moveFor, tipFor, videoSearch, type Pt } from "./moves";

const d = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
describe("exercise demos", () => {
  it("has a tip for every exercise and a drawing for nearly all, with no strays", () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    expect(EXERCISES.filter((e) => !tipFor(e.id)).map((e) => e.id)).toEqual([]);
    expect(Object.keys(MOVES).filter((k) => !ids.has(k))).toEqual([]);
    expect(EXERCISES.filter((e) => !moveFor(e.id)).map((e) => e.id).sort()).toEqual(["elliptical", "med-ball-rotational-throw", "open-book-rotation", "reverse-pec-deck", "side-lying-adductor-pullback"]);
    expect(videoSearch("Farmer's Carry")).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=how%20to/);
  });
  // The far side is drawn a few units off to show depth, so it gets a little more room.
  it("never stretches a limb or puts one through the floor", () => {
    const bad: string[] = [];
    for (const [id, m] of Object.entries(MOVES)) m.p.forEach((p, i) => {
      const j = joints(m, p);
      const lim = (n: string, a: Pt, b: Pt, len: number) => { if (d(a, b) > len * 1.16 + (n.startsWith("far") ? 9 : 0)) bad.push(`${id}[${i}] ${n} ${d(a, b).toFixed(0)}/${len}`); };
      if (!m.front) { lim("thigh", j.hip, j.kn, LEN.th); lim("far thigh", j.hip, j.kf, LEN.th); lim("upper arm", j.sh, j.el, LEN.ua); lim("far upper arm", j.sh, j.ef, LEN.ua); lim("torso", j.hip, j.sh, LEN.to); }
      lim("shin", j.kn, j.an, LEN.sh); lim("far shin", j.kf, j.af, LEN.sh); lim("forearm", j.el, j.ha, LEN.fa); lim("far forearm", j.ef, j.hf, LEN.fa);
      for (const [n, q] of Object.entries(j)) if (Array.isArray(q) && (q[1] > 168 || Number.isNaN(q[0]))) bad.push(`${id}[${i}] ${n} below floor ${q[1].toFixed(0)}`);
    });
    expect(bad).toEqual([]);
  });
  it("loops through every pose smoothly", () => {
    for (const m of Object.values(MOVES)) { const seen = new Set<number>(); for (let t = 0; t < 12000; t += 40) { const [a, b, k] = frameAt(m, t); expect(m.p[a] && m.p[b]).toBeTruthy(); expect(k >= 0 && k <= 1).toBe(true); seen.add(k < 0.5 ? a : b); } expect(seen.size).toBe(m.p.length); }
  });
});
