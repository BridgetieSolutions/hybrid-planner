import { useState } from "react";
import { MACRO_NAMES } from "../domain/defaults";
import { allSlots, carbRank } from "../domain/engine";
import { factsFor } from "../domain/nutrition";
import { PORTION_RULES } from "../domain/portions";
import { UNITS, type Amount, type AmountUnit, type AppState, type Combo, type DayPlan, type Food, type Macro, type MacroSlot, type MealWindow, type Pick } from "../domain/types";
import { todayKey } from "../domain/dates";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Dot, Icon, Seg, Sheet, Star, macroColor } from "./kit";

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
  const { app } = useStore();
  const [slot, setSlot] = useState<MacroSlot | null>(null);
  const picks = P.picksOn(app, date);
  const has = w.slots.some((s) => picks[s.key]?.length);
  const usual = has && P.isUsual(app, date, w.id);
  const toggle = () => store.set(usual ? P.stopUsual(app, date, w.id) : P.setUsual(app, date, w.id, todayKey()), usual ? `${w.label} no longer repeats` : `${w.label} set for every day. Change any day as you go`);
  return (
    <section className="rounded-xl bg-panel px-1.5 pt-1.5 pb-1.5">
      <div className="flex min-h-11 items-center gap-2 pl-2.5">
        <h3 className="flex flex-1 items-baseline gap-2 text-[22px]">{w.label}{w.hint && <span className="font-sans text-[14px] font-normal text-dim">{w.hint}</span>}</h3>
        {has && <button aria-pressed={usual} aria-label={`${w.label}: use every day`} onClick={toggle} className={`flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-[14px] font-medium ${usual ? "text-ink" : "text-dim underline underline-offset-4"}`}>{usual && <Icon n="check" size={16} />}{usual ? "Every day" : "Use every day"}</button>}
      </div>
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
  const sug = app.core.trackAmounts && picks.length ? P.portionsFor(app, date) : null;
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
     {app.core.trackAmounts && picks.map((p) => <AmountRow key={`${p.foodId} ${p.amount?.n} ${p.amount?.unit} ${sug?.amounts[s.key]?.[p.foodId]?.unit}`} p={p} suggested={sug?.amounts[s.key]?.[p.foodId]} name={name(p.foodId)} showName={picks.length > 1} date={date} slot={s.key} />)}
    </li>
  );
}

const PLURAL: Partial<Record<AmountUnit, string>> = { cup: "cups", piece: "pieces", scoop: "scoops", serving: "servings" };

export const showAmount = (a: { n: number; unit: AmountUnit }, note?: string) => `${a.n} ${note && a.unit !== "g" && a.unit !== "oz" && /slice|packet/.test(note) ? note.split(" ")[0] + (a.n > 1 ? "s" : "") : a.n > 1 ? PLURAL[a.unit] ?? a.unit : a.unit}`;

function AmountRow({ p, name, showName, date, slot, suggested }: { p: Pick; name: string; showName: boolean; date: string; slot: string; suggested?: Amount }) {
  const { app } = useStore();
  const food = app.core.foods.find((f) => f.id === p.foodId);
  const facts = food && factsFor(food);
  const hint = suggested && P.preferred(app, p.foodId, suggested);
  const [text, setText] = useState(p.amount ? String(p.amount.n) : "");
  const [unit, setUnit] = useState<AmountUnit>(p.amount?.unit ?? hint?.unit ?? food?.unit ?? "serving");
  const [label, setLabel] = useState(false);
  const put = (a?: Amount) => store.set(P.setAmount(store.get().app, date, slot, p.foodId, a));
  const save = (t: string, u: AmountUnit) => {
    const v = parseFloat(t.replace(",", "."));
    const n = Number.isFinite(v) && v > 0 ? v : undefined;
    if (n === undefined) setText("");
    if (n === p.amount?.n && (n === undefined || u === p.amount?.unit)) return;
    put(n === undefined ? undefined : { n, unit: u });
  };
  const cooked = facts?.note && !/slice|packet/.test(facts.note) ? ` ${facts.note}` : "";
  const same = hint && p.amount && p.amount.n === hint.n && p.amount.unit === hint.unit;
  return (
    <div className="px-2.5 pb-2">
      {showName && <p className="text-[14px] font-medium">{name}</p>}
      <div className="flex items-center gap-1.5">
        <span className="flex-1 text-[14px] leading-snug text-dim">
          {hint && same ? `Suggested${cooked && `,${cooked}`}` : hint ? <button type="button" className="min-h-11 text-left text-ink underline underline-offset-4" aria-label={`Use suggested ${showAmount(hint, facts?.note)} of ${name}`} onClick={() => put(hint)}>Use {showAmount(hint, facts?.note)}{cooked}</button>
            : app.core.profile && food && !facts ? <button type="button" className="min-h-11 text-left underline underline-offset-4" onClick={() => setLabel(true)}>Add label info</button> : "Amount"}
        </span>
        <input className="field w-18 bg-panel px-1 text-center" inputMode="decimal" aria-label={`Amount of ${name}`} placeholder="0" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => save(text, unit)} />
        <select className="field w-28 bg-panel" aria-label={`Unit for ${name}`} value={unit} onChange={(e) => { const u = e.target.value as AmountUnit; setUnit(u); save(text, u); }}>{UNITS.map((u) => <option key={u} value={u}>{PLURAL[u] ?? u}</option>)}</select>
      </div>
      {label && food && <FactsSheet food={food} onClose={() => setLabel(false)} />}
    </div>
  );
}

/** Label numbers for one food, so portions can be worked out. */
export function FactsSheet({ food, onClose }: { food: Food; onClose: () => void }) {
  const have = factsFor(food);
  const [unit, setUnit] = useState<AmountUnit>(have?.unit ?? "serving");
  const [v, setV] = useState({ carbs: have ? String(have.carbs) : "", protein: have ? String(have.protein) : "", fat: have ? String(have.fat) : "", grams: have?.grams ? String(have.grams) : "" });
  const num = (s: string) => { const n = parseFloat(s.replace(",", ".")); return Number.isFinite(n) && n >= 0 && n <= 500 ? n : undefined; };
  const c = num(v.carbs), p = num(v.protein), f = num(v.fat);
  const main = { quick: c, complex: c, protein: p, fat: f, greens: 1, electrolytes: 1 }[food.macro];
  const ok = c !== undefined && p !== undefined && f !== undefined && !!main;
  const save = () => { store.set(P.patchFood(store.get().app, food.id, { facts: { unit, carbs: c!, protein: p!, fat: f!, ...(num(v.grams) ? { grams: num(v.grams) } : {}) } }), `${food.name} updated`); onClose(); };
  return (
    <Sheet title={food.name} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok) save(); }}>
        <p className="text-[15px] text-dim">Copy these from the label. They're used to suggest portions.</p>
        <label className="block text-[14px] text-dim">Numbers are for one<select className="field mt-1 text-ink" value={unit} onChange={(e) => setUnit(e.target.value as AmountUnit)}>{UNITS.map((u) => <option key={u} value={u}>{u === "g" ? "gram" : u}</option>)}</select></label>
        <div className="grid grid-cols-3 gap-2">{(["carbs", "protein", "fat"] as const).map((k) => <label key={k} className="text-[14px] text-dim">{k[0].toUpperCase() + k.slice(1)}, g<input className="field mt-1 text-ink" inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}</div>
        <label className="block text-[14px] text-dim">Weight of one, in grams (optional)<input className="field mt-1 text-ink" inputMode="decimal" value={v.grams} onChange={(e) => setV({ ...v, grams: e.target.value })} /></label>
        <button className="btn-main w-full" disabled={!ok}>Save</button>
        {food.facts && <button type="button" className="btn w-full" onClick={() => { store.set(P.patchFood(store.get().app, food.id, { facts: undefined }), "Label info cleared"); onClose(); }}>Clear my numbers</button>}
      </form>
    </Sheet>
  );
}

/** The day's suggested totals, shown only while amounts are being recorded. */
export function PortionPanel({ date }: { date: string }) {
  const { app } = useStore();
  if (!app.core.trackAmounts) return null;
  const s = P.portionsFor(app, date);
  if (!s) return <p className="mt-3 rounded-xl bg-panel px-4 py-3 text-[15px] text-dim">Finish setup on the Plan tab to get suggested portions.</p>;
  const next = P.useSuggested(app, date);
  const any = Object.keys(s.amounts).length > 0;
  const big = s.gap.carbs >= PORTION_RULES.showGapFrom;
  return (
    <div className="mt-3 rounded-xl bg-panel p-4">
      <p className="text-[15px]"><b className="font-semibold">Rough targets for this day</b></p>
      <dl className="mt-1 grid grid-cols-3 gap-2">{([["carbs", "complex"], ["protein", "protein"], ["fat", "fat"]] as const).map(([k, m]) => <div key={k} className="flex flex-col-reverse"><dt className="flex items-center gap-1.5 text-[14px] text-dim"><Dot c={macroColor(m)} />{k}</dt><dd className="m-0 font-display text-[28px] leading-tight font-semibold">{Math.round(s.targets[k] / 5) * 5} g</dd></div>)}</dl>
      {any && big && <p className="mt-2 text-[14px] text-dim">These meals don't cover a whole day. There's room for about {Math.round(s.gap.carbs / 10) * 10} g more carbs, or the same energy from other food. Serve more or snack when you're hungry.</p>}
      {any && next !== app && <button className="btn mt-3 w-full" onClick={() => store.set(next, "Suggested amounts added. Change any that aren't right")}>Use all suggested amounts</button>}
    </div>
  );
}

function PickSheet({ slot, where, date, onClose }: { slot: MacroSlot; where: string; date: string; onClose: () => void }) {
  const { app } = useStore();
  const picks = P.picksOn(app, date)[slot.key] ?? [];
  return <FoodPicker title={slotName(slot)} sub={`${where}${slot.level ? `, ${slot.level.toLowerCase()} portion` : ""}${slot.reason ? `. ${slot.reason}` : ""}`} macros={slot.macros} ids={picks.map((p) => p.foodId)} onClose={onClose}
    put={(ids, st = store.get().app) => store.set(P.setSlot(st, date, slot.key, ids.map((foodId) => picks.find((p) => p.foodId === foodId) ?? { foodId })))} />;
}

/** Bottom sheet of foods for one slot. `put` gets the new selection, plus the state to build on when a food was just created. */
export function FoodPicker({ title, sub, macros, ids, put, onClose }: { title: string; sub: string; macros: Macro[]; ids: string[]; put: (ids: string[], st?: AppState) => void; onClose: () => void }) {
  const { app } = useStore();
  const [multi, setMulti] = useState(ids.length > 1);
  const [name, setName] = useState("");
  const foods = app.core.foods.filter((f) => !f.archived && macros.includes(f.macro)).sort((a, b) => Number(!!b.fav) - Number(!!a.fav));
  const tap = (id: string) => {
    if (multi) return put(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
    put([id]); onClose();
  };
  const add = () => {
    const n = name.trim();
    if (!n) return;
    const st = P.addFood(store.get().app, n, macros[0]);
    const f = st.core.foods.find((x) => x.macro === macros[0] && x.name.toLowerCase() === n.toLowerCase())!;
    put(multi ? [...ids, f.id] : [f.id], st);
    setName(""); if (!multi) onClose();
  };
  return (
    <Sheet title={title} onClose={onClose}
      action={<button className={`btn ${multi ? "bg-ink text-ground" : ""}`} aria-pressed={multi} onClick={() => setMulti(!multi)}>Pick several</button>}>
      <p className="mb-2 text-[15px] text-dim">{sub}</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {foods.map((f) => {
          const on = ids.includes(f.id);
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
      {ids.length > 0 && <button className="btn mt-2 w-full" onClick={() => { put([]); onClose(); }}>Clear this slot</button>}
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
  const [open, setOpen] = useState(false);
  const { filled, total } = fillCount(app, dates);
  const run = (next: AppState, none: string) => {
    const got = fillCount(next, dates).filled - filled;
    if (got) store.set(next, `Filled ${got} slot${got === 1 ? "" : "s"}`); else store.say(filled === total ? `Every slot in this ${noun} is filled` : none);
  };
  return (
    <div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {app.core.combos.map((c) => <button key={c.id} className="btn shrink-0 bg-ink text-ground" onClick={() => { const next = P.applyCombo(app, c.id, dates), n = fillCount(next, dates); if (next === app) store.say(`${c.name} has nothing left to fill`); else store.set(next, `${c.name} used: ${n.filled} of ${n.total} slots filled`); }}>{c.name}</button>)}
        <button className="btn shrink-0" onClick={() => setOpen(true)}>{app.core.combos.length ? "Default days" : "Set up default days"}</button>
        <button className="btn shrink-0" onClick={() => run(P.repeatLastWeek(app, dates), "Nothing picked last week to repeat yet")}>Repeat last week</button>
        <button className="btn shrink-0" onClick={() => run(P.fillFavorites(app, dates), "Star foods in Foods first, then this fills from them")}>Favorites</button>
        {saveFrom && filled > 0 && <button className="btn shrink-0" onClick={() => store.set(P.clearDay(app, saveFrom), "Day cleared")}>Clear day</button>}
      </div>
      {open && <DefaultDays dates={dates} noun={noun} saveFrom={saveFrom} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Sits under the day's meals: keep what's picked here as a default day. */
export function SaveDay({ date }: { date: string }) {
  const { app } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const n = Object.keys(P.dayFoods(app, date)).length;
  if (!n) return null;
  const same = app.core.combos.find((c) => c.name.toLowerCase() === name.trim().toLowerCase());
  const save = (nm: string, id?: string) => { store.set(P.saveDay(store.get().app, date, nm, id), `${nm.trim()} ${id ? "updated" : "saved"}. Find it at the top of Fuel`); setOpen(false); setName(""); };
  return (
    <>
      <button className="btn mt-2 w-full" onClick={() => setOpen(true)}>Save this day's food</button>
      {open && (
        <Sheet title="Save this day's food" onClose={() => setOpen(false)}>
          <p className="mb-3 text-[15px] text-dim">Keeps the {n} {n === 1 ? "meal slot" : "meal slots"} you filled as a default day. Use it on any day or a whole week in one tap.</p>
          <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) save(same?.name ?? name, same?.id); }}>
            <label className="block text-[14px] text-dim">Name<input className="field mt-1 text-ink" placeholder="Run day, Rest day, Travel" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
            <button className="btn-main mt-3 w-full" disabled={!name.trim()}>{same ? `Update ${same.name}` : "Save as new"}</button>
          </form>
          {app.core.combos.length > 0 && <section className="mt-5"><h3 className="mb-1 text-xl">Or update one you have</h3><p className="mb-2 text-[14px] text-dim">Changes the meals this day has and keeps its others.</p>
            <ul className="space-y-1.5">{app.core.combos.map((c) => <li key={c.id}><button className="btn w-full" onClick={() => save(c.name, c.id)}>Update {c.name}</button></li>)}</ul></section>}
        </Sheet>
      )}
    </>
  );
}

const count = (c: Combo) => Object.values(c.foods).flat().length;

export function DefaultDays({ dates, noun, saveFrom, onClose }: { dates: string[]; noun: string; saveFrom?: string; onClose: () => void }) {
  const { app } = useStore();
  const [edit, setEdit] = useState<Combo | null>(null);
  const [mode, setMode] = useState<"fill" | "replace">("fill");
  const { filled } = fillCount(app, dates);
  const name = (id: string) => app.core.foods.find((f) => f.id === id && !f.archived)?.name;
  const use = (c: Combo) => {
    const next = P.applyCombo(app, c.id, dates, mode === "replace");
    const now = fillCount(next, dates);
    if (next === app) { store.say(`${c.name} has nothing left to fill`); return; }
    store.set(next, `${c.name} used: ${now.filled} of ${now.total} slots filled`);
    onClose();
  };
  const fresh = (foods: Record<string, string[]>): Combo => ({ id: P.uid(), name: "", foods });
  return (
    <Sheet title="Default days" onClose={onClose}>
      <p className="mb-3 text-[15px] text-dim">A default fills whatever it can on this {noun}. If a meal isn't in the default, it uses your closest pick of the same food type.</p>
      {filled > 0 && app.core.combos.length > 0 && <div className="mb-3"><Seg label="When slots already have food" value={mode} options={[["fill", "Fill empty slots"], ["replace", "Replace uneaten"]]} onChange={setMode} /></div>}
      <ul className="space-y-1.5">
        {app.core.combos.map((c) => (
          <li key={c.id} className="flex items-center gap-1 rounded-xl bg-raised py-2 pr-1.5 pl-3.5">
            <span className="flex-1"><b className="block text-[17px] font-medium">{c.name}</b><span className="line-clamp-2 text-[14px] text-dim">{[...new Set(Object.values(c.foods).flat())].map(name).filter(Boolean).join(", ") || "No foods yet"}</span></span>
            <button className="icon-btn" aria-label={`Edit ${c.name}`} onClick={() => setEdit(c)}><Icon n="edit" size={18} /></button>
            <button className="btn bg-ink text-ground" aria-label={`Use ${c.name}`} disabled={!count(c)} onClick={() => use(c)}>Use</button>
          </li>
        ))}
      </ul>
      <div className="mt-3 space-y-2">
        <button className="btn w-full" onClick={() => setEdit(fresh({}))}><Icon n="plus" size={18} />New default day</button>
        {saveFrom && filled > 0 && <button className="btn w-full" onClick={() => setEdit(fresh(P.dayFoods(app, saveFrom)))}>Start from this day's picks</button>}
      </div>
      {edit && <EditDefault start={edit} onClose={() => setEdit(null)} />}
    </Sheet>
  );
}

const SLOTS = allSlots();
function EditDefault({ start, onClose }: { start: Combo; onClose: () => void }) {
  const { app } = useStore();
  const [c, setC] = useState(start);
  const [slot, setSlot] = useState<{ s: MacroSlot; where: string } | null>(null);
  const exists = app.core.combos.some((x) => x.id === c.id);
  const food = (id: string) => app.core.foods.find((f) => f.id === id);
  const ok = c.name.trim().length > 0 && count(c) > 0;
  const save = () => { store.set(P.putCombo(store.get().app, { ...c, name: c.name.trim() }), `${c.name.trim()} saved`); onClose(); };
  return (
    <Sheet title={exists ? "Edit default day" : "New default day"} onClose={onClose} action={<button className="btn bg-ink text-ground" disabled={!ok} onClick={save}>Save</button>}>
      <label className="mb-1 block text-[14px] text-dim">Name<input className="field mt-1 text-ink" placeholder="Run day, Rest day, Travel" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></label>
      <p className="mb-3 text-[14px] text-dim">Pick what you usually eat. Skip anything you like; meals a day doesn't need are ignored.</p>
      {SLOTS.map((w) => (
        <section key={w.id} className="mb-4"><h3 className="mb-1.5 text-xl">{w.label}</h3>
          <ul className="space-y-1">{w.slots.map((s) => { const names = (c.foods[s.key] ?? []).map(food).filter((f) => f && !f.archived).map((f) => f!.name); return (
            <li key={s.key}><button className="flex min-h-13 w-full items-center gap-2 rounded-lg bg-raised px-3 py-1.5 text-left" onClick={() => setSlot({ s, where: w.label })}>
              <span className="flex-1">{names.length > 0 && <span className="block text-[17px] font-medium">{names.join(" + ")}</span>}<span className="flex items-center gap-1.5 text-[14px] text-dim"><Dot c={macroColor(s.macros[0])} />{slotName(s)}</span></span>{!names.length && <span className="text-dim"><Icon n="plus" size={20} /></span>}</button></li>); })}</ul>
        </section>
      ))}
      {exists && <button className="btn w-full text-warn" onClick={() => { store.set(P.patchCore(app, { combos: app.core.combos.filter((x) => x.id !== c.id) }), `${start.name} deleted`); onClose(); }}>Delete this default day</button>}
      {slot && <FoodPicker title={slotName(slot.s)} sub={slot.where} macros={slot.s.macros} ids={c.foods[slot.s.key] ?? []} onClose={() => setSlot(null)}
        put={(ids, st) => { if (st) store.set(st); setC((x) => ({ ...x, foods: { ...x.foods, [slot.s.key]: ids } })); }} />}
    </Sheet>
  );
}
