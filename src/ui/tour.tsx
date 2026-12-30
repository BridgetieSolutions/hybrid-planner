import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import type { AppState } from "../domain/types";
import { Icon } from "./kit";

export type TourTab = "today" | "week" | "plan" | "food" | "cart";
interface Stop { when: string; tab: TourTab; at: string; title: string; text: string }

/**
 * Follows the order people use the app, not the order of the tabs: set up once, plan the week, do the day, check in.
 * Each stop says what this is and what to do with it. `at` matches a data-tour attribute; a missing target centers the card.
 */
export const STOPS: Stop[] = [
  { when: "Once, to set up", tab: "food", at: "foods", title: "Tell it what you eat", text: "This is your food list. Star at least five you really eat, and add any that are missing. The meal shortcuts use your starred foods." },
  { when: "Before each week", tab: "week", at: "week-row", title: "Fit training to your week", text: "Your plan is already laid out here. Check it against your calendar and tap the arrows to move what won't work. Meals adjust to match." },
  { when: "Before each week", tab: "week", at: "week-fill", title: "Fill the food in one tap", text: "Use a default day, last week or your favorites to fill all seven days. Then change only the meals you want different." },
  { when: "Before each week", tab: "cart", at: "grocery", title: "Shop from the list", text: "Those meals become a list of what to buy, by store section. Check off what you have at home, then send or copy the rest." },
  { when: "Each day", tab: "today", at: "session", title: "Open Today and train", text: "Do the workout from here and log it as you go. Logged lifts set next time's weights. Run out of time? You can move what's left to another day." },
  { when: "Each day", tab: "today", at: "fuel", title: "Know when to eat more", text: "Taller bars mean more carbs. They follow today's workout, and dinner goes up when tomorrow is hard. Get the tall ones right first." },
  { when: "Each day", tab: "today", at: "meal", title: "Check meals off", text: "Check each one off as you eat. Plans changed? Tap the food to switch it. Like the whole day? Save it below the meals to reuse." },
  { when: "Every two weeks", tab: "plan", at: "plan", title: "See if it's working", text: "Plan shows the block you're in and why. Check in with your weight here, then open Stats to see what your logs add up to." },
];

type Box = { top: number; left: number; width: number; height: number };

export function Tour({ setTab, onDone }: { setTab: (t: TourTab) => void; onDone: (to?: TourTab) => void }) {
  const [i, setI] = useState(-1); // -1 = welcome, STOPS.length = finish
  const [box, setBox] = useState<Box | null>(null);
  const main = useRef<HTMLButtonElement>(null);
  const stop = STOPS[i];
  const { app } = useStore();
  const starred = firstSteps(app)[0].done;

  useEffect(() => { if (stop) setTab(stop.tab); else if (i >= STOPS.length) setTab("today"); }, [i]);
  useLayoutEffect(() => {
    setBox(null);
    if (!stop) return;
    let live = true;
    const measure = () => {
      const el = document.querySelector(`[data-tour="${stop.at}"]`);
      if (!live || !el) return;
      const r = el.getBoundingClientRect(), pad = 6, top = Math.max(8, r.top - pad);
      // A tall target is trimmed so the card always has room underneath.
      const card = document.querySelector("[data-tour-card]")?.getBoundingClientRect().height ?? 230;
      const room = top < innerHeight / 2 ? innerHeight - card - 28 : innerHeight - 8;
      setBox({ top, left: Math.max(6, r.left - pad), width: Math.min(innerWidth - 12, r.width + pad * 2), height: Math.max(48, Math.min(r.bottom + pad, room) - top) });
    };
    // The tab changes first, then the target scrolls to the upper part of the screen so the card fits below it.
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-tour="${stop.at}"]`);
      if (el) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - 72));
      requestAnimationFrame(measure);
    }, 40);
    addEventListener("resize", measure); addEventListener("scroll", measure, { passive: true });
    return () => { live = false; clearTimeout(t); removeEventListener("resize", measure); removeEventListener("scroll", measure); };
  }, [i]);
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [i]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone();
      if (e.key === "Tab") { // keep focus on the card
        const f = [...document.querySelectorAll<HTMLElement>("[data-tour-card] button")]; const n = f.indexOf(document.activeElement as HTMLElement);
        e.preventDefault(); f[(n + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
      }
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, [onDone]);

  const last = i === STOPS.length;
  const below = !box || box.top < innerHeight / 2;
  const place = !stop || !box ? { top: "50%", transform: "translateY(-50%)" } : below ? { top: box.top + box.height + 12 } : { bottom: innerHeight - box.top + 12 };
  return (
    <div className="fixed inset-0 z-30" style={{ background: box ? "transparent" : "#0a0c0dd9" }}>
      {box && <div className="absolute rounded-2xl outline-2 outline-ink" style={{ ...box, boxShadow: "0 0 0 200vmax #0a0c0dd9" }} />}
      <div data-tour-card role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-d" className="absolute inset-x-4 mx-auto max-w-md rounded-2xl bg-ink p-5 text-ground" style={place}>
        {stop && <p className="text-[14px] font-semibold">{stop.when}</p>}
        <h2 id="tour-t" className="text-[27px]">{i < 0 ? "How a week works" : last ? (starred ? "You're ready" : "Start with your foods") : stop!.title}</h2>
        <p id="tour-d" className="mt-1.5 text-[16px]">{i < 0 ? "Your training decides your food, and your food builds your grocery list. See it in eight quick stops, in the order you'll use them." : last ? (starred ? "Open Today each morning and work down the page. For more tips, tap Guide at the top of Today." : "Star five foods now and the rest gets faster. A short checklist on Today walks you through what's next, and Guide has more tips.") : stop!.text}</p>
        <div className="mt-4 flex items-center gap-2">
          {i < 0 ? <button type="button" className="min-h-11 pr-3 text-[15px] underline underline-offset-4" onClick={() => onDone()}>Skip</button>
            : !last ? <><button type="button" className="min-h-11 pr-2 text-[15px] underline underline-offset-4" onClick={() => onDone()}>End</button><span className="text-[14px]" aria-live="polite">{i + 1} of {STOPS.length}</span></> : !starred ? <button type="button" className="min-h-11 pr-3 text-[15px] underline underline-offset-4" onClick={() => onDone()}>Go to Today</button> : null}
          <span className="flex-1" />
          {i > 0 && !last && <button type="button" className="min-h-11 rounded-lg px-3 text-[15px] font-medium" onClick={() => setI(i - 1)}>Back</button>}
          <button ref={main} type="button" className="min-h-11 rounded-lg bg-ground px-5 text-[16px] font-semibold text-ink outline-offset-2 outline-ground" onClick={() => (last ? onDone(starred ? "today" : "food") : setI(i + 1))}>{i < 0 ? "Show me" : last ? (starred ? "Open Today" : "Star my foods") : "Next"}</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- first-week checklist ---------- */
export const firstSteps = (app: AppState) => [
  { id: "star", done: app.core.foods.filter((f) => f.fav && !f.archived).length >= 5, title: "Star at least 5 foods you eat", why: "Makes every other shortcut faster", go: "food" as const },
  { id: "usual", done: Object.keys(app.core.usual).length > 0, title: "Set one everyday meal", why: "Breakfast is the easy one: pick it, then tap Use every day", go: "fuel" as const },
  { id: "default", done: app.core.combos.length > 0, title: "Build a default day", why: "Start with a run day or a lift day", go: "fuel" as const },
  { id: "max", done: Object.keys(app.core.maxes).length > 0, title: "Add a max for one big lift", why: "Gives you a starting weight from day one. A recent hard set works too", go: "plan" as const },
  { id: "log", done: P.anyLogged(app), title: "Log your first workout", why: "Suggested weights and Stats start from here", go: "session" as const },
];

export function FirstWeek({ setTab }: { setTab: (t: TourTab) => void }) {
  const { app } = useStore();
  const steps = firstSteps(app), left = steps.filter((s) => !s.done).length;
  if (app.core.checklistHidden || !app.core.tourDone) return null;
  const hide = () => store.set(P.patchCore(app, { checklistHidden: true }));
  const go = (to: "food" | "fuel" | "session" | "plan") => {
    if (to === "food" || to === "plan") return setTab(to);
    const el = document.querySelector(`[data-tour="${to}"]`);
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 16, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <section className="mt-4 rounded-xl bg-panel p-2 pt-3" aria-label="First week checklist">
      <div className="flex items-center pl-2"><h2 className="flex-1 text-[22px]">{left ? "Your first week" : "You're set up"}</h2><button className="min-h-11 px-2 text-[14px] text-dim underline underline-offset-4" onClick={hide}>{left ? "Hide" : "Done"}</button></div>
      {left ? (
        <ul className="space-y-1">{steps.map((s) => (
          <li key={s.id}><button disabled={s.done} onClick={() => go(s.go)} className="flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left disabled:opacity-100">
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? "border-ink bg-ink text-ground" : "border-dim"}`}>{s.done && <Icon n="check" size={16} />}</span>
            <span className="flex-1"><span className={`block text-[16px] font-medium ${s.done ? "text-dim line-through" : ""}`}>{s.title}{s.done && <span className="sr-only"> (done)</span>}</span>{!s.done && <span className="text-[14px] text-dim">{s.why}</span>}</span>
            {!s.done && <span className="text-dim"><Icon n="right" size={18} /></span>}
          </button></li>))}</ul>
      ) : <p className="px-2 pb-2 text-[15px] text-dim">Keep checking off meals and workouts. In about two weeks, open Plan, then Stats, to see what's working.</p>}
    </section>
  );
}
