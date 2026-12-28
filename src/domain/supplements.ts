import { DOSE_TIME_LABELS, FUEL_RULES } from "./fuelRules";
import { isRun } from "./engine";
import type { Dose, DoseTime, Session, Supplement } from "./types";

const ORDER: DoseTime[] = ["pre", "breakfast", "during", "recovery", "dinner", "bed"];

const paceMinutes = (p?: string) => {
  const m = p?.match(/(\d+):(\d\d)/);
  return m ? Number(m[1]) + Number(m[2]) / 60 : FUEL_RULES.fallbackPaceMinPerMile;
};
export const estMinutes = (s: Session) => (isRun(s) && s.miles ? s.miles * paceMinutes(s.pace) : 0);

/** Pure: today's sessions + the stack in, timed doses out. */
export function computeDoses(sessions: Session[], stack: Supplement[]): Dose[] {
  const training = sessions.some((s) => FUEL_RULES.load[s.type] !== "none");
  const long = sessions.some((s) => estMinutes(s) >= FUEL_RULES.longSessionMinutes);
  const doses: Dose[] = [];
  for (const s of stack) {
    if (!s.on) continue;
    if (s.when === "training" && !training) continue;
    if (s.when === "long60" && !long) continue;
    for (const t of s.times) {
      // Session-relative timing has nothing to hang on when there's no session.
      const time: DoseTime = !training && (t === "pre" || t === "recovery" || t === "during") ? "breakfast" : t;
      doses.push({
        key: `${s.id}:${t}`, supplementId: s.id, name: s.name, serving: s.serving,
        time, timeLabel: DOSE_TIME_LABELS[time], magnesiumMg: s.magnesiumMg ?? 0,
      });
    }
  }
  return doses.sort((a, b) => ORDER.indexOf(a.time) - ORDER.indexOf(b.time));
}
