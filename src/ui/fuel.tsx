import { useState } from "react";
import { MACRO_NAMES } from "../domain/defaults";
import { carbRank } from "../domain/engine";
import { UNITS, type AmountUnit, type DayPlan, type MacroSlot, type MealWindow, type Pick } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Dot, Icon, Sheet, Star, macroColor } from "./kit";

const SHORT: Record<string, string> = { preRun: "Pre-run", breakfast: "Bkfst", lunch: "Lunch", midday: "Midday", afternoon: "Post", dinner: "Dinner" };
const dinnerWhy = (p: DayPlan) => p.windows.find((w) => w.id === "dinner")?.slots.find((s) => s.macros[0] === "complex" && s.reason?.endsWith("tomorrow"))?.reason;

/** The day's carb load at a glance; tonight's bar turns run-colored when tomorrow raised it. */
export function CarbCurve({ plan }: { plan: DayPlan }) {
  const why = dinnerWhy(plan);
  return (
    <figure className="m-0" aria-label={`Carb emphasis by meal: ${plan.windows.map((w) => `${w.label} ${carbRank(w)} of 5`).join(", ")}`}>
      <div className="flex h-20 items-end gap-1.5" aria-hidden="true">
        {plan.windows.map((w) => {
          const r = carbRank(w);
          return <div key={w.id} className="flex-1 rounded-t" style={{ height: r ? `${r * 20}%` : "3px", background: !r ? "var(--color-raised)" : w.id === "dinner" && why ? "var(--color-run)" : "var(--color-complex)" }} />;
        })}
      </div>
      <div className="mt-1 flex gap-1.5 text-center text-[13px] text-dim" aria-hidden="true">{plan.windows.map((w) => <span key={w.id} className="flex-1">{SHORT[w.id]}</span>)}</div>
      <figcaption className="mt-1.5 text-[14px] text-dim">Carbs by meal{why && <span className="text-run">. Dinner is up for {why.replace(" tomorrow", "")} tomorrow</span>}</figcaption>
    </figure>
  );
}

export function WindowCard({ w, date }: { w: MealWindow; date: string }) {
  const [slot, setSlot] = useState<MacroSlot | null>(null);
  return (
    <section className="rounded-xl bg-panel px-1.5 pt-3 pb-1.5">
      <h3 className="flex items-baseline gap-2 px-2.5 pb-1.5 text-[22px]">{w.label}{w.hint && <span className="font-sans text-[14px] font-normal text-dim">{w.hint}</span>}</h3>
      <ul className="space-y-1">{w.slots.map((s) => <SlotRow key={s.key} s={s} date={date} onOpen={() => setSlot(s)} />)}</ul>
      {slot && <PickSheet slot={slot} where={w.label} date={date} onClose={() => setSlot(null)} />}
    </section>
  );
}

const slotName = (s: MacroSlot) => (s.macros.length > 1 ? "Quick / complex carb" : MACRO_NAMES[s.macros[0]]);

function SlotRow({ s, date, onOpen }: { s: MacroSlot; date: string; onOpen: () => void }) {
  const { app } = useStore();
  const picks = P.picksOn(app, date)[s.key] ?? [];
  const name = (id: string) => app.core.foods.find((f) => f.id === id)?.name ?? "Removed food";
  const done = picks.length > 0 && picks.every((p) => p.eaten);
  const tag = (
    <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-dim">
      <Dot c={macroColor(s.macros[0])} />{slotName(s)}{s.level && <span>· {s.level}</span>}{s.reason && <span className={s.reason.endsWith("tomorrow") ? "text-run" : ""}>· {s.reason}</span>}
    </span>
  );
  return (
    <li className="rounded-lg bg-raised">
     <div className="flex items-center">
      <button className="flex min-h-14 flex-1 items-center gap-2 px-2.5 py-1.5 text-left" onClick={onOpen}>
        <span className="flex-1">
          {picks.length > 0 && <span className={`block text-[17px] font-medium ${done ? "text-dim line-through" : ""}`}>{picks.map((p) => name(p.foodId)).join(" + ")}</span>}
          {tag}
        </span>
        {!picks.length && <span className="text-dim"><Icon n="plus" size={20} /></span>}
      </button>
      {picks.length > 0 && <Check on={done} label={`Ate ${picks.map((p) => name(p.foodId)).join(", ")}`} onClick={() => store.set(P.setSlot(app, date, s.key, picks.map((p) => ({ ...p, eaten: !done }))))} />}
     </div>
     {app.core.trackAmounts && picks.map((p) => <AmountRow key={p.foodId} p={p} name={name(p.foodId)} showName={picks.length > 1} date={date} slot={s.key} />)}
    </li>
  );
}

const PLURAL: Partial<Record<AmountUnit, string>> = { cup: "cups", piece: "pieces", scoop: "scoops", serving: "servings" };

function AmountRow({ p, name, showName, date, slot }: { p: Pick; name: string; showName: boolean; date: string; slot: string }) {
  const { app } = useStore();
  const [text, setText] = useState(p.amount ? String(p.amount.n) : "");
  const [unit, setUnit] = useState<AmountUnit>(p.amount?.unit ?? app.core.foods.find((f) => f.id === p.foodId)?.unit ?? "serving");
  const save = (t: string, u: AmountUnit) => {
    const v = parseFloat(t.replace(",", "."));
    const n = Number.isFinite(v) && v > 0 ? v : undefined;
    if (n === undefined) setText("");
    if (n === p.amount?.n && (n === undefined || u === p.amount?.unit)) return;
    store.set(P.setAmount(store.get().app, date, slot, p.foodId, n === undefined ? undefined : { n, unit: u }));
  };
  return (
    <div className="flex items-center gap-1.5 px-2.5 pb-2">
      <span className="flex-1 text-[14px] text-dim">{showName ? name : "Amount"}</span>
      <input className="field w-20 bg-panel text-center" inputMode="decimal" aria-label={`Amount of ${name}`} placeholder="0" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => save(text, unit)} />
      <select className="field w-28 bg-panel" aria-label={`Unit for ${name}`} value={unit} onChange={(e) => { const u = e.target.value as AmountUnit; setUnit(u); save(text, u); }}>{UNITS.map((u) => <option key={u} value={u}>{PLURAL[u] ?? u}</option>)}</select>
    </div>
  );
}

function PickSheet({ slot, where, date, onClose }: { slot: MacroSlot; where: string; date: string; onClose: () => void }) {
  const { app } = useStore();
  const picks = P.picksOn(app, date)[slot.key] ?? [];
  const [multi, setMulti] = useState(picks.length > 1);
  const [name, setName] = useState("");
  const foods = app.core.foods.filter((f) => !f.archived && slot.macros.includes(f.macro)).sort((a, b) => Number(!!b.fav) - Number(!!a.fav));
  const put = (ids: string[], st = store.get().app) => store.set(P.setSlot(st, date, slot.key, ids.map((foodId) => picks.find((p) => p.foodId === foodId) ?? { foodId })));
  const tap = (id: string) => {
    const has = picks.some((p) => p.foodId === id);
    if (multi) return put(has ? picks.filter((p) => p.foodId !== id).map((p) => p.foodId) : [...picks.map((p) => p.foodId), id]);
    put([id]); onClose();
  };
  const add = () => {
    const n = name.trim();
    if (!n) return;
    const st = P.addFood(store.get().app, n, slot.macros[0]);
    const f = st.core.foods.find((x) => x.macro === slot.macros[0] && x.name.toLowerCase() === n.toLowerCase())!;
    put(multi ? [...picks.map((p) => p.foodId), f.id] : [f.id], st);
    setName(""); if (!multi) onClose();
  };
  return (
    <Sheet title={slotName(slot)} onClose={onClose}
      action={<button className={`btn ${multi ? "bg-ink text-ground" : ""}`} aria-pressed={multi} onClick={() => setMulti(!multi)}>Pick several</button>}>
      <p className="mb-2 text-[15px] text-dim">{where}{slot.level && `, ${slot.level.toLowerCase()} portion`}{slot.reason && `. ${slot.reason}`}</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {foods.map((f) => {
          const on = picks.some((p) => p.foodId === f.id);
          return (
            <li key={f.id}><button aria-pressed={on} onClick={() => tap(f.id)}
              className={`flex min-h-13 w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-base leading-tight font-medium ${on ? "bg-ink text-ground" : "bg-raised"}`}>
              <Dot c={macroColor(f.macro)} /><span className="flex-1">{f.name}</span>{f.fav && <span className="scale-75 text-quick"><Star on /></span>}
            </button></li>
          );
        })}
      </ul>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="field" aria-label="Add a food" placeholder="Add a food" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()}>Add</button>
      </form>
      {picks.length > 0 && <button className="btn mt-2 w-full" onClick={() => { put([]); onClose(); }}>Clear this slot</button>}
    </Sheet>
  );
}

export const fillCount = (app: ReturnType<typeof store.get>["app"], dates: string[]) => {
  let total = 0, filled = 0;
  for (const d of dates) {
    const p = P.picksOn(app, d);
    for (const s of P.planFor(app, d).windows.flatMap((w) => w.slots)) { total++; if (p[s.key]?.length) filled++; }
  }
  return { total, filled };
};

/** One-tap fills. Only touches empty slots. */
export function FillBar({ dates, noun, saveFrom }: { dates: string[]; noun: string; saveFrom?: string }) {
  const { app } = useStore();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const { filled, total } = fillCount(app, dates);
  const run = (next: typeof app, none: string) => {
    const got = fillCount(next, dates).filled - filled;
    if (got) store.set(next, `Filled ${got} slot${got === 1 ? "" : "s"}`); else store.say(filled === total ? `Every slot in this ${noun} is filled` : none);
  };
  return (
    <div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        <button className="btn shrink-0" onClick={() => run(P.repeatLastWeek(app, dates), "Nothing picked last week to repeat yet")}>Repeat last week</button>
        <button className="btn shrink-0" onClick={() => run(P.fillFavorites(app, dates), "Star foods in Foods first, then this fills from them")}>Favorites</button>
        {app.core.combos.map((c) => (
          <span key={c.id} className="flex shrink-0 rounded-lg bg-raised">
            <button className="min-h-11 pl-3.5 text-[15px] font-medium" onClick={() => run(P.applyCombo(app, c.id, dates), "That combo has nothing for the open slots")}>{c.name}</button>
            <button className="icon-btn w-9" aria-label={`Delete combo ${c.name}`} onClick={() => store.set(P.patchCore(app, { combos: app.core.combos.filter((x) => x !== c) }), `${c.name} deleted`)}><Icon n="x" size={16} /></button>
          </span>
        ))}
        {saveFrom && filled > 0 && <button className="btn shrink-0" onClick={() => setNaming(true)}>Save as combo</button>}
        {saveFrom && filled > 0 && <button className="btn shrink-0" onClick={() => store.set(P.clearDay(app, saveFrom), "Day cleared")}>Clear day</button>}
      </div>
      {naming && saveFrom && (
        <Sheet title="Save as combo" onClose={() => setNaming(false)}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; store.set(P.saveCombo(app, saveFrom, name.trim()), `${name.trim()} saved`); setName(""); setNaming(false); }}>
            <input className="field" aria-label="Combo name" placeholder="Long run day" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn-main" disabled={!name.trim()}>Save</button>
          </form>
        </Sheet>
      )}
    </div>
  );
}
