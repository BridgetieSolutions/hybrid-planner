import { describe, expect, it } from "vitest";
import { ROUTINE, TOPICS } from "./guide";
import { STOPS } from "./tour";

const files = import.meta.glob(["../App.tsx", "./*.tsx", "!./guide.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const code = Object.values(files).join("\n");
const all = [...ROUTINE, ...TOPICS];
describe("guide", () => {
  it("only names buttons that exist in the app", () => {
    const named = all.flatMap((t) => t.tips).flatMap((t) => { const p = t.split("**"); expect(p.length % 2, t).toBe(1); return p.filter((_, i) => i % 2); });
    expect(named.length).toBeGreaterThan(15);
    expect(named.filter((n) => !code.includes(`>${n}<`) && !code.includes(`"${n}"`) && !code.includes(`${n}</button>`))).toEqual([]);
  });
  it("only links to places that exist", () => {
    for (const t of all) if (t.go?.at) expect(code, t.title).toMatch(new RegExp(`data-tour=(\\{[^}]*)?"${t.go.at}"`));
  });
  it("walks through a week in order, pointing at real parts of the app", () => {
    for (const s of STOPS) { expect(code, s.title).toMatch(new RegExp(`data-tour=(\\{[^}]*)?"${s.at}"`)); expect(s.text.length, s.title).toBeLessThan(165); }
    expect([...new Set(STOPS.map((s) => s.when))]).toEqual(["Once, to set up", "Before each week", "Each day", "Every two weeks"]);
  });
  it("stays brief", () => { for (const t of all) { expect(t.tips.length).toBeLessThanOrEqual(5); for (const x of t.tips) expect(x.length, x).toBeLessThan(140); } });
});
