import { useState } from "react";
import { addDays, monthDay, todayKey, weekOf } from "../domain/dates";
import { EXERCISES } from "../domain/exercises";
import { canMax, e1rm, isEach } from "../domain/loads";
import { locate } from "../domain/program";
import type { Exercise } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Icon, Seg, Sheet } from "./kit";

const num = (s: string, max: number) => { const n = parseFloat(s.replace(",", ".")); return Number.isFinite(n) && n > 0 && n <= max ? n : undefined; };

export function MaxSheet({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const { app } = useStore();
  const had = app.core.maxes[ex.id];
  const [way, setWay] = useState<"set" | "max">(had && !had.set ? "max" : "set");
  const [w, setW] = useState(had ? String(had.set?.w ?? had.w) : "");
  const [r, setR] = useState(had?.set ? String(had.set.r) : "");
  const weight = num(w, 1500), reps = num(r, 12);
  const max = way === "max" ? weight : weight && reps ? (Math.round(reps) === 1 ? weight : e1rm(weight, Math.round(reps))) : undefined;
  const each = isEach(ex) ? " each" : "";
  const save = () => { store.set(P.setMax(store.get().app, ex.id, { w: Math.round(max!), date: todayKey(), ...(way === "set" ? { set: { w: weight!, r: Math.round(reps!) } } : {}) }), `${ex.name} max saved: ${Math.round(max!)} lb${each}`); onClose(); };
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (max) save(); }}>
        <Seg label="How to enter it" value={way} options={[["set", "From a recent set"], ["max", "I know my max"]]} onChange={setWay} />
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[14px] text-dim">{way === "set" ? "Weight" : "One-rep max"}, lb{each}<input className="field mt-1 text-ink" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label>
          {way === "set" && <label className="text-[14px] text-dim">Reps, 1 to 12<input className="field mt-1 text-ink" inputMode="numeric" value={r} onChange={(e) => setR(e.target.value)} /></label>}
        </div>
        {way === "set" && <p className="text-[15px]">{max ? <>Estimated max: <b className="font-display text-[24px] font-semibold">{Math.round(max)} lb{each}</b></> : <span className="text-dim">Use a hard set from the last month or two, where you had little or nothing left. Sets of 3 to 8 are the most accurate.</span>}</p>}
        <p className="text-[14px] text-dim">{each ? "Enter the weight of one dumbbell. " : ""}You don't need to test a true max to use this. If you do, warm up well and use a spotter or safety bars.</p>
        <button className="btn-main w-full" disabled={!max}>Save</button>
        {had && <button type="button" className="btn w-full text-warn" onClick={() => { store.set(P.setMax(store.get().app, ex.id, null), `${ex.name} max removed`); onClose(); }}>Remove</button>}
      </form>
    </Sheet>
  );
}

/** Maxes for the lifts in the current block, plus any others entered. */
export function MaxList({ today }: { today: string }) {
  const { app } = useStore();
  const [edit, setEdit] = useState<Exercise | null>(null);
  const [all, setAll] = useState(false);
  const g = app.core.program, at = g && locate(g, weekOf(today)), rank = { main: 0, secondary: 1, accessory: 2 } as Record<string, number>;
  const block = g?.blocks[at?.block ?? 0];
  const planned = (block?.days ?? []).flatMap((d) => d.items).filter((i) => i.block in rank).sort((a, b) => rank[a.block] - rank[b.block]).map((i) => i.ex);
  const ids = [...new Set([...planned, ...Object.keys(app.core.maxes)])].filter((id) => canMax(P.exerciseOf(app, id)));
  const rows = ids.map((id) => ({ ex: P.exerciseOf(app, id), max: P.currentMax(app, id, addDays(today, 1)) }));
  const shown = all ? rows : rows.slice(0, 5);
  const others = [...app.core.exercises, ...EXERCISES].filter((e) => canMax(e) && !ids.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section data-tour="maxes">
      <h2 className="text-[26px]">Your maxes</h2>
      <p className="mb-2 text-[14px] text-dim">These set your starting weights, then update as you log. Bench, squat and deadlift also give rough guesses for similar lifts.</p>
      <ul className="divide-y divide-line rounded-xl bg-panel">
        {shown.map(({ ex, max }) => { const each = isEach(ex) ? " each" : ""; return (
          <li key={ex.id}><button className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" onClick={() => setEdit(ex)}>
            <span className="flex-1"><span className="block text-[16px] font-medium">{ex.name}</span>{max && <span className="text-[14px] text-dim">{max.source === "entered" ? `Entered ${monthDay(max.date)}` : max.source === "logged" ? `From your sets, ${monthDay(max.date)}` : `Rough guess from ${max.from}`}</span>}</span>
            {max ? <span className={`font-display text-xl font-semibold ${max.source === "related" ? "text-dim" : ""}`}>{max.source === "related" ? "~" : ""}{Math.round(max.w)} lb{each}</span> : <span className="flex items-center gap-1 text-[15px] text-dim"><Icon n="plus" size={18} />Add</span>}
          </button></li>); })}
      </ul>
      {rows.length > 5 && <button className="btn mt-2 w-full" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
      <select className="field mt-2" aria-label="Add a max for another lift" value="" onChange={(e) => setEdit(P.exerciseOf(app, e.target.value))}><option value="" disabled>Add another lift</option>{others.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
      {edit && <MaxSheet key={edit.id} ex={edit} onClose={() => setEdit(null)} />}
    </section>
  );
}
