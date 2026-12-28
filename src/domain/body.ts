import { HR, PROTEIN_G_PER_KG } from "./programRules";
import type { Profile } from "./types";

/** U.S. Navy tape method, inches. Returns null when the measurements can't be right. */
export function navyBodyFat(sex: "male" | "female", heightIn: number, neck: number, waist: number, hip = 0): number | null {
  const girth = sex === "male" ? waist - neck : waist + hip - neck;
  if (!(heightIn > 0 && neck > 0 && waist > 0 && girth > 0) || (sex === "female" && !(hip > 0))) return null;
  const v = sex === "male"
    ? 86.01 * Math.log10(girth) - 70.041 * Math.log10(heightIn) + 36.76
    : 163.205 * Math.log10(girth) - 97.684 * Math.log10(heightIn) - 78.387;
  return v >= 3 && v <= 60 ? Math.round(v * 10) / 10 : null;
}

const r5 = (n: number) => Math.round(n / 5) * 5;
/** Daily protein range in grams. At higher body fat it's based on a leaner reference weight, so the target stays realistic. */
export function proteinRange(p: Pick<Profile, "weightLb" | "bodyFat" | "sex">): [number, number] {
  const cap = p.sex === "male" ? 25 : 33;
  const lb = p.bodyFat && p.bodyFat > cap ? (p.weightLb * (1 - p.bodyFat / 100)) / (1 - cap / 100) : p.weightLb;
  const kg = lb / 2.2046;
  return [r5(kg * PROTEIN_G_PER_KG[0]), r5(kg * PROTEIN_G_PER_KG[1])];
}
export const leanMass = (weightLb: number, bodyFat: number) => Math.round(weightLb * (1 - bodyFat / 100));

export const maxHr = (age: number) => 208 - 0.7 * age;
export const mediumHr = (age: number) => HR.medium.map((x) => r5(maxHr(age) * x)).join("–");
export const easyHr = (age: number) => `under ${r5(maxHr(age) * HR.easyMax)}`;
