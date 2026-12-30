import { expect, it } from "vitest";
import * as P from "../state/planner";
const D = "2026-12-30";
it("saves a day's food as a default, reuses it, and updates without losing other meals", () => {
  let st = P.initialState();
  const slots = P.planFor(st, D).windows.flatMap((w) => w.slots), pr = slots.find((s) => s.macros[0] === "protein")!;
  expect(P.saveDay(st, D, "Empty")).toBe(st);
  st = P.setSlot(st, D, pr.key, [{ foodId: "salmon" }]);
  expect(P.saveDay(st, D, "  ")).toBe(st);
  st = P.saveDay(st, D, " General day ");
  expect(st.core.combos).toMatchObject([{ name: "General day", foods: { [pr.key]: ["salmon"] } }]);
  const id = st.core.combos[0].id;
  st = P.putCombo(st, { ...st.core.combos[0], foods: { ...st.core.combos[0].foods, "other:slot": ["banana"] } });
  st = P.saveDay(P.setSlot(st, D, pr.key, [{ foodId: "steak" }]), D, "General day", id);
  expect(st.core.combos).toHaveLength(1);
  expect(st.core.combos[0].foods).toEqual({ [pr.key]: ["steak"], "other:slot": ["banana"] });
  const other = P.applyCombo(st, id, ["2027-01-06"]);
  expect(JSON.stringify(P.picksOn(other, "2027-01-06"))).toContain("steak");
});
