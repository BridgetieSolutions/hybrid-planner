import { useState } from "react";
import { MOMENTOUS_THREE, slug } from "../domain/defaults";
import { DOSE_TIME_LABELS, FUEL_RULES } from "../domain/fuelRules";
import { computeDoses } from "../domain/supplements";
import type { DoseTime, DoseWhen, Supplement } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Icon, Sheet } from "./kit";
import { weekOf } from "../domain/dates";

export function SuppCard({ date }: { date: string }) {
  const { app } = useStore();
  const [open, setOpen] = useState(false);
  const doses = computeDoses(P.sessionsOn(app, date), app.core.supplements);
  const taken = app.weeks[weekOf(date)]?.taken[date] ?? [];
  const anyOn = app.core.supplements.some((s) => s.on);

  // Magnesium stacks quietly across products, including electrolyte packets picked as food.
  const picks = P.picksOn(app, date);
  const foodMg = P.planFor(app, date).windows.flatMap((w) => w.slots).flatMap((s) => picks[s.key] ?? [])
    .reduce((n, p) => n + (app.core.foods.find((f) => f.id === p.foodId)?.magnesiumMg ?? 0), 0);
  const mg = doses.reduce((n, d) => n + d.magnesiumMg, 0) + foodMg;

  return (
    <section data-tour="supps">
      <div className="mb-2 flex items-center"><h2 className="flex-1 text-[26px]">Supplements</h2><button className="btn" onClick={() => setOpen(true)}>Edit stack</button></div>
      {!anyOn ? (
        <div className="rounded-xl bg-panel p-4">
          <p className="mb-3 text-[15px] text-dim">Nothing in your stack. The Momentous Three is whey, creatine and omega-3.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn bg-ink text-ground" onClick={addThree}>Add the Momentous Three</button>
            <button className="btn" onClick={() => setOpen(true)}>Choose my own</button>
          </div>
        </div>
      ) : doses.length === 0 ? <p className="rounded-xl bg-panel p-4 text-[15px] text-dim">Nothing due on this kind of day.</p> : (
        <ul className="space-y-1 rounded-xl bg-panel p-1.5">
          {doses.map((d) => {
            const on = taken.includes(d.key);
            return (
              <li key={d.key} className="flex items-center rounded-lg bg-raised pl-2.5">
                <div className="flex-1 py-2"><div className={`text-[17px] font-medium ${on ? "text-dim line-through" : ""}`}>{d.name}</div><div className="text-[14px] text-dim">{d.timeLabel} · {d.serving}</div></div>
                <Check on={on} label={`Took ${d.name}, ${d.timeLabel}`} onClick={() => store.set(P.toggleDose(app, date, d.key))} />
              </li>
            );
          })}
        </ul>
      )}
      {mg > FUEL_RULES.magnesiumUpperLimitMg && (
        <p className="mt-2 flex gap-2 rounded-lg bg-run/20 px-2.5 py-2 text-[14px] text-warn"><span className="mt-0.5"><Icon n="warn" size={16} /></span><span>{mg} mg magnesium from supplements today. NIH's adult upper limit is {FUEL_RULES.magnesiumUpperLimitMg} mg.</span></p>
      )}
      {open && <StackSheet onClose={() => setOpen(false)} />}
    </section>
  );
}

const patch = (id: string, p: Partial<Supplement>) => {
  const { app } = store.get();
  store.set(P.patchCore(app, { supplements: app.core.supplements.map((s) => (s.id === id ? { ...s, ...p } : s)) }));
};
const addThree = () => {
  const { app } = store.get();
  store.set(P.patchCore(app, { supplements: app.core.supplements.map((s) => (MOMENTOUS_THREE.includes(s.id) ? { ...s, on: true } : s)) }), "Whey, creatine and omega-3 added");
};

const WHEN: [DoseWhen, string][] = [["daily", "Every day"], ["training", "Training days"], ["long60", "Runs 60+ min"]];
const TIMES = Object.entries(DOSE_TIME_LABELS) as [DoseTime, string][];

export function StackSheet({ onClose }: { onClose: () => void }) {
  const { app } = useStore();
  const [name, setName] = useState("");
  const list = app.core.supplements;
  const add = () => {
    const n = name.trim();
    store.set(P.patchCore(app, { supplements: [...list, { id: `c-${slug(n)}-${P.uid()}`, name: n, serving: "1 serving", times: ["breakfast"], when: "daily", on: true, custom: true }] }));
    setName("");
  };
  return (
    <Sheet title="Supplement stack" onClose={onClose}>
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add(); }}>
        <input className="field" aria-label="Add your own supplement" placeholder="Add your own" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()}>Add</button>
      </form>
      <ul className="space-y-1.5">
        {[...list].sort((a, b) => Number(!!b.custom) - Number(!!a.custom)).map((s) => (
          <li key={s.id} className="rounded-lg bg-raised p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <div className="text-[17px] font-medium">{s.name}</div>
                <div className="text-[14px] text-dim">{s.brand ? `${s.brand} · ` : ""}{s.serving}</div>
              </div>
              <button role="switch" aria-checked={s.on} aria-label={`${s.name} in stack`} onClick={() => patch(s.id, { on: !s.on })} className="flex h-11 items-center">
                <span className={`flex h-7 w-12 items-center rounded-full p-0.5 ${s.on ? "justify-end bg-ink" : "bg-ground"}`}><span className={`size-6 rounded-full ${s.on ? "bg-ground" : "bg-dim"}`} /></span>
              </button>
            </div>
            {s.label && <p className="mt-1 text-[14px] text-dim">{s.label}</p>}
            {s.on && (
              <div className="mt-2.5 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select className="field bg-panel" aria-label={`${s.name}: which days`} value={s.when} onChange={(e) => patch(s.id, { when: e.target.value as DoseWhen })}>{WHEN.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                  {s.times.length === 1
                    ? <select className="field bg-panel" aria-label={`${s.name}: time`} value={s.times[0]} onChange={(e) => patch(s.id, { times: [e.target.value as DoseTime] })}>{TIMES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                    : <p className="self-center text-[14px] text-dim">{s.times.map((t) => DOSE_TIME_LABELS[t]).join(" + ")}</p>}
                </div>
                <input key={s.id} className="field bg-panel" aria-label={`${s.name}: serving`} defaultValue={s.serving} onBlur={(e) => e.target.value.trim() && e.target.value !== s.serving && patch(s.id, { serving: e.target.value.trim() })} />
              </div>
            )}
            {s.url && <a className="mt-1 inline-flex min-h-11 items-center text-[14px] underline underline-offset-4" href={s.url} target="_blank" rel="noopener noreferrer">Product page</a>}
            {s.custom && <button className="min-h-11 text-[14px] text-warn underline underline-offset-4" onClick={() => store.set(P.patchCore(app, { supplements: list.filter((x) => x.id !== s.id) }), `${s.name} removed`)}>Remove</button>}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[14px] text-dim">Servings and timing come from Momentous product pages, read Dec 28, 2026. Check your label. Clear new supplements with your doctor if you take medication, manage a condition or get regular blood work: creatine can raise creatinine, and biotin can skew some lab tests.</p>
    </Sheet>
  );
}
