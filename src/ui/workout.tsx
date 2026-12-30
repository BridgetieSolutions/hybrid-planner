import { useEffect, useState } from "react";
import { addDays, dayShort, todayKey } from "../domain/dates";
import { BLOCKS, BLOCK_NAMES, EXERCISES, PATTERNS, PATTERN_NAMES, blockFor, customExercise } from "../domain/exercises";
import { canMax, isEach, showSets, suggestLoad } from "../domain/loads";
import { estLiftMinutes, options } from "../domain/program";
import { SESSION_NAMES, slug } from "../domain/defaults";
import type { Block, Exercise, Feel, LiftItem, Pattern, Session, SetLog } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { shareWorkout } from "./share";
import { MaxSheet } from "./maxes";
import { DemoSheet } from "./figure";
import { CarrySheet } from "./carry";
import { Check, Icon, Seg, Sheet } from "./kit";

const unitOf = (e: Exercise) => (e.unit === "reps" ? "" : ` ${e.unit}`);
export const range = (i: Pick<LiftItem, "lo" | "hi">) => (i.lo === i.hi ? `${i.lo}` : `${i.lo}–${i.hi}`);
export const target = (i: LiftItem, e: Exercise) => `${i.sets} x ${range(i)}${unitOf(e)}${e.perSide ? " each side" : ""}`;
const restText = (s: number) => (s < 60 ? `${s} sec` : `${Math.floor(s / 60)}${s % 60 ? `:${String(s % 60).padStart(2, "0")}` : ""} min`);
const takesWeight = (i: LiftItem, e: Exercise) => e.custom || (i.block !== "prep" && i.block !== "cond" && !(["jump", "throw"].includes(e.pattern) && e.equipment !== "db") && !(e.equipment === "bw" && e.unit !== "reps"));
export const setsDone = (s: Session) => (s.items ?? []).reduce((n, i) => n + (i.log ?? []).slice(0, i.sets).filter((l) => l?.done).length, 0);

/** Short list for the session card. */
export function LiftSummary({ s }: { s: Session }) {
  const { app } = useStore();
  const items = s.items ?? [];
  if (!items.length) return <p className="mt-1 text-[15px] text-dim">No exercises yet.</p>;
  const main = items.filter((i) => i.block !== "prep");
  return (
    <ul className="mt-2 space-y-1">
      {(main.length ? main : items).map((i) => { const e = P.exerciseOf(app, i.ex); return <li key={i.id} className="flex gap-3 text-[15px]"><span className="flex-1">{e.name}{i.from && <span className="text-dim"> · from {dayShort(i.from.date)}</span>}</span><span className="shrink-0 text-dim">{i.sets} x {range(i)}{unitOf(e)}</span></li>; })}
    </ul>
  );
}

export function WorkoutSheet({ id, date, onClose }: { id: string; date: string; onClose: () => void }) {
  const { app } = useStore();
  const s = P.sessionsOn(app, date).find((x) => x.id === id);
  const [picker, setPicker] = useState<{ item?: LiftItem } | null>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const [carry, setCarry] = useState(false);
  const [rest, setRest] = useState<{ end: number; total: number } | null>(null);
  if (!s) return null;
  const items = s.items ?? [];
  const easy = P.isEasyWeek(app, date);
  const total = items.reduce((n, i) => n + i.sets, 0);
  const update = (itemId: string, f: (i: LiftItem) => LiftItem) => store.set(P.setItems(store.get().app, s, (all) => all.map((i) => (i.id === itemId ? f(i) : i))));
  const setLog = (item: LiftItem, k: number, p: SetLog) => update(item.id, (i) => ({ ...i, log: Array.from({ length: Math.max(i.sets, i.log?.length ?? 0) }, (_, j) => (j === k ? { ...i.log?.[j], ...p } : i.log?.[j] ?? {})) }));
  const shift = (idx: number, by: number) => store.set(P.setItems(app, s, (all) => { const a = [...all]; const [x] = a.splice(idx, 1); a.splice(idx + by, 0, x); return a; }));
  const finish = (feel: Feel) => store.set(P.updateSession(store.get().app, { ...P.sessionsOn(store.get().app, date).find((x) => x.id === id)!, log: { ...s.log, done: true, feel } }));
  return (
    <Sheet title={s.title ?? SESSION_NAMES[s.type]} onClose={onClose} action={rest ? <RestTimer key={rest.end} {...rest} onEnd={() => setRest(null)} /> : undefined}>
      <p className="mb-3 text-[15px] text-dim">{setsDone(s)} of {total} sets done, about {estLiftMinutes(items)} min{easy && ". Easy week: keep it light"}</p>
      {BLOCKS.filter((b) => items.some((i) => i.block === b)).map((b) => (
        <section key={b} className="mb-5">
          <h3 className="mb-1.5 text-xl text-dim">{BLOCK_NAMES[b]}</h3>
          <div className="space-y-2">
            {items.filter((i) => i.block === b).map((i) => {
              const idx = items.indexOf(i);
              return <Lift key={i.id + i.ex} item={i} s={s} easy={easy} editing={edit === i.id} onEdit={() => setEdit(edit === i.id ? null : i.id)} onSwap={() => setPicker({ item: i })}
                onLog={(k, p) => { setLog(i, k, p); if (p.done && b !== "prep") setRest({ end: Date.now() + i.rest * 1000, total: i.rest }); }} onChange={(p) => update(i.id, (x) => ({ ...x, ...p }))}
                onRemove={() => { store.set(P.setItems(app, s, (all) => all.filter((x) => x.id !== i.id)), `${P.exerciseOf(app, i.ex).name} removed`); setEdit(null); }}
                up={idx > 0 && items[idx - 1].block === b ? () => shift(idx, -1) : undefined} down={idx < items.length - 1 && items[idx + 1].block === b ? () => shift(idx, 1) : undefined} />;
            })}
          </div>
        </section>
      ))}
      <button className="btn w-full" onClick={() => setPicker({})}><Icon n="plus" size={18} />Add exercise</button>
      {items.length > 0 && <button className="btn mt-2 w-full" onClick={() => void shareWorkout(s)}><Icon n="share" size={18} />Share this workout</button>}
      {P.refillPlan(app, s) && <button className="btn mt-2 w-full" onClick={() => { const st = store.get().app, full = P.refillPlan(st, s); if (full) store.set(P.updateSession(st, full), "Full workout is back. Your logged sets stayed"); }}>Put back the missing exercises</button>}
      {P.partlyDone(s) && P.stillOpen(app, s).length > 0 && <button className="btn mt-2 w-full" onClick={() => setCarry(true)}><Icon n="move" size={18} />Finish the rest another day</button>}
      {carry && <CarrySheet src={s} start={addDays(todayKey() > s.date ? todayKey() : s.date, 1)} onClose={() => setCarry(false)} onDone={() => setCarry(false)} />}
      {s.type !== "mobility" && items.length > 0 && (
        <section className="mt-6">
          <h3 className="text-xl">How was it?</h3>
          <p className="mb-2 text-[14px] text-dim">Marks it done and adjusts this day's sets next week.</p>
          <Seg label="How was it" value={s.log?.feel ?? ("" as Feel)} options={[["easy", "Too easy"], ["right", "Right"], ["hard", "Too much"]]} onChange={finish} />
        </section>
      )}
      {picker && <ExercisePicker s={s} item={picker.item} onClose={() => setPicker(null)} />}
    </Sheet>
  );
}

function RestTimer({ end, total, onEnd }: { end: number; total: number; onEnd: () => void }) {
  const [now, setNow] = useState(Date.now());
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  useEffect(() => { if (left > 0) return; const t = setTimeout(onEnd, 4000); return () => clearTimeout(t); }, [left === 0]);
  return <button type="button" onClick={onEnd} aria-label="Rest timer, tap to stop" className="relative min-h-11 min-w-24 overflow-hidden rounded-lg bg-raised px-3 font-display text-xl font-semibold"><span className="absolute inset-y-0 left-0 bg-lift/35" style={{ width: `${(100 * left) / total}%` }} /><span className="relative">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Go"}</span></button>;
}

function Cell({ value, onCommit, label, ph }: { value?: number; onCommit: (n?: number) => void; label: string; ph?: string }) {
  const [t, setT] = useState(value === undefined ? "" : String(value));
  useEffect(() => { setT(value === undefined ? "" : String(value)); }, [value]);
  return <input aria-label={label} inputMode="decimal" placeholder={ph} value={t} onChange={(e) => setT(e.target.value)} onFocus={(e) => e.target.select()}
    onBlur={() => { const v = parseFloat(t.replace(",", ".")); const x = Number.isFinite(v) && v >= 0 ? v : undefined; if (x !== value) onCommit(x); }} className="field bg-panel px-1 text-center text-[17px]" />;
}

function Lift({ item, s, easy, editing, onEdit, onSwap, onLog, onChange, onRemove, up, down }: { item: LiftItem; s: Session; easy: boolean; editing: boolean; onEdit: () => void; onSwap: () => void; onLog: (k: number, p: SetLog) => void; onChange: (p: Partial<LiftItem>) => void; onRemove: () => void; up?: () => void; down?: () => void }) {
  const { app } = useStore();
  const e = P.exerciseOf(app, item.ex);
  const past = P.history(app, item.ex, s.date);
  const max = P.currentMax(app, item.ex, s.date);
  const tip = suggestLoad(item, e, past, s.block, easy, max);
  const [askMax, setAskMax] = useState(false);
  const [demo, setDemo] = useState(false);
  const own = max && max.source !== "related";
  const weighted = takesWeight(item, e);
  const hard = ["main", "secondary", "accessory"].includes(item.block);
  const last = past[0] && showSets(past[0].item.log);
  return (
    <article className="rounded-xl bg-raised p-3">
      <div className="flex items-start gap-1">
        <div className="flex-1">
          <h4 className="m-0 text-[18px] leading-snug font-semibold">{e.name}</h4>
          <p className="text-[15px]">{target(item, e)}{item.left !== undefined && <span className="text-dim"> · stop with {item.left} left</span>}</p>
          {item.block !== "prep" && <p className="text-[14px] text-dim">Rest {restText(item.rest)}{item.block === "power" && ". Fast reps, stop before you slow down"}</p>}
        </div>
        <button className="btn min-h-11 bg-panel px-3 text-[14px]" onClick={onSwap}>Swap</button>
        <button className="icon-btn" aria-label={`Edit ${e.name}`} aria-expanded={editing} onClick={onEdit}><Icon n="edit" size={18} /></button>
      </div>
      {last && <p className="mt-1 text-[14px] text-dim">Last: {last}</p>}
      {weighted && tip.why && <p className="mt-1 text-[14px]">{tip.weight !== undefined && <b className="font-semibold">{tip.weight} lb{isEach(e) ? " each" : ""}. </b>}<span className="text-dim">{tip.why}</span></p>}
      <div className="flex flex-wrap gap-x-5">
        {!e.custom && <button type="button" className="flex min-h-11 items-center gap-1 text-[14px] text-lift" onClick={() => setDemo(true)}><Icon n="play" size={16} /><span className="underline underline-offset-4">How to do it</span></button>}
        {hard && canMax(e) && <button type="button" className="min-h-11 text-[14px] text-dim underline underline-offset-4" onClick={() => setAskMax(true)}>{own ? `Max: ${Math.round(max.w)} lb${isEach(e) ? " each" : ""}` : "Add your max"}</button>}
      </div>
      {demo && <DemoSheet ex={e} onClose={() => setDemo(false)} />}
      {askMax && <MaxSheet ex={e} onClose={() => setAskMax(false)} />}
      {editing && (
        <div className="mt-3 space-y-2 rounded-lg bg-panel p-2.5">
          <Step label="Sets" v={item.sets} min={1} max={12} set={(sets) => onChange({ sets })} />
          <Step label={e.unit === "reps" ? "Reps, low" : `Low, ${e.unit}`} v={item.lo} min={1} max={600} by={e.unit === "sec" || e.unit === "yd" ? 5 : 1} set={(lo) => onChange({ lo, hi: Math.max(lo, item.hi) })} />
          <Step label={e.unit === "reps" ? "Reps, high" : `High, ${e.unit}`} v={item.hi} min={1} max={600} by={e.unit === "sec" || e.unit === "yd" ? 5 : 1} set={(hi) => onChange({ hi, lo: Math.min(hi, item.lo) })} />
          {item.left !== undefined && <Step label="Reps left in the tank" v={item.left} min={0} max={5} set={(left) => onChange({ left })} />}
          <Step label="Rest, seconds" v={item.rest} min={0} max={600} by={15} set={(r) => onChange({ rest: r })} />
          <div className="flex gap-2">{up && <button className="btn flex-1" onClick={up}>Move up</button>}{down && <button className="btn flex-1" onClick={down}>Move down</button>}<button className="btn flex-1 text-warn" onClick={onRemove}>Remove</button></div>
        </div>
      )}
      <ul className="mt-2 space-y-1">
        {Array.from({ length: item.sets }, (_, k) => {
          const l = item.log?.[k] ?? {};
          const w = l.w ?? (weighted ? tip.weight : undefined);
          const prev = item.log?.[k - 1];
          return (
            <li key={k} className="grid grid-cols-[22px_1fr_1fr_44px] items-center gap-2">
              <span className="text-center text-[14px] text-dim">{k + 1}</span>
              {weighted ? <Cell label={`${e.name} set ${k + 1} pounds`} ph={w !== undefined ? String(w) : prev?.w !== undefined ? String(prev.w) : "lb"} value={l.w} onCommit={(x) => onLog(k, { w: x })} /> : <span />}
              <Cell label={`${e.name} set ${k + 1} ${e.unit}`} ph={range(item)} value={l.r} onCommit={(x) => onLog(k, { r: x })} />
              <Check square on={!!l.done} label={`${e.name} set ${k + 1} done`} onClick={() => onLog(k, l.done ? { done: false } : { done: true, r: l.r ?? item.hi, ...(weighted && l.w === undefined && (prev?.w ?? w) !== undefined ? { w: prev?.w ?? w } : {}) })} />
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function Step({ label, v, set, min, max, by = 1 }: { label: string; v: number; set: (n: number) => void; min: number; max: number; by?: number }) {
  return (
    <div className="flex items-center"><span className="flex-1 text-[15px]">{label}</span>
      <button className="btn w-11 px-0 text-xl" aria-label={`${label} down`} disabled={v <= min} onClick={() => set(Math.max(min, v - by))}>−</button>
      <span className="w-14 text-center font-display text-xl font-semibold">{v}</span>
      <button className="btn w-11 px-0 text-xl" aria-label={`${label} up`} disabled={v >= max} onClick={() => set(Math.min(max, v + by))}>+</button>
    </div>
  );
}

function ExercisePicker({ s, item, onClose }: { s: Session; item?: LiftItem; onClose: () => void }) {
  const { app } = useStore();
  const cur = item && P.exerciseOf(app, item.ex);
  const [pattern, setPattern] = useState<Pattern>(cur?.pattern ?? "squat");
  const [q, setQ] = useState("");
  const [demo, setDemo] = useState<Exercise | null>(null);
  const [scope, setScope] = useState<"one" | "block">(s.slot !== undefined && item ? "block" : "one");
  const [block, setBlock] = useState<Block>(item?.block ?? "secondary");
  const p = app.core.profile;
  const fits = new Set(options(pattern, p ?? { equipment: "gym", limits: [], experience: "advanced" }).map((e) => e.id));
  const all = [...app.core.exercises, ...EXERCISES];
  const query = q.trim().toLowerCase();
  const list = query ? all.filter((e) => e.name.toLowerCase().includes(query)) : all.filter((e) => e.pattern === pattern).sort((a, b) => Number(fits.has(b.id)) - Number(fits.has(a.id)));
  const choose = (e: Exercise, st = store.get().app) => {
    store.set(item ? P.swapExercise(st, s, item.id, e, scope === "block") : P.addExercise(st, s, e, block), item ? `${cur!.name} swapped for ${e.name}` : `${e.name} added`);
    onClose();
  };
  const create = () => {
    const e = customExercise(`c-${slug(q)}-${P.uid()}`, q.trim(), pattern);
    const st = store.get().app;
    choose(e, P.patchCore(st, { exercises: [...st.core.exercises, e] }));
  };
  const note = (e: Exercise) => [e.equipment === "gym" ? "Gym" : e.equipment === "db" ? "Dumbbell" : "Bodyweight", query ? PATTERN_NAMES[e.pattern] : "", p && e.stress.some((x) => p.limits.includes(x)) ? "Loads an area you're working around" : ""].filter(Boolean).join(" · ");
  return (
    <Sheet title={item ? `Swap ${cur!.name}` : "Add exercise"} onClose={onClose}>
      <div className="space-y-3">
        {item && s.slot !== undefined && <Seg label="Apply to" value={scope} options={[["block", "Rest of this block"], ["one", "Just today"]]} onChange={setScope} />}
        <input className="field" type="search" aria-label="Search exercises" placeholder="Search, or type a new one" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className={item ? "" : "grid grid-cols-2 gap-2"}>
          <select className="field" aria-label="Movement" value={pattern} onChange={(e) => { const x = e.target.value as Pattern; setPattern(x); setQ(""); if (!item) setBlock(blockFor(x)); }}>{PATTERNS.map((x) => <option key={x} value={x}>{PATTERN_NAMES[x]}</option>)}</select>
          {!item && <select className="field" aria-label="Part of the workout" value={block} onChange={(e) => setBlock(e.target.value as Block)}>{BLOCKS.map((b) => <option key={b} value={b}>{BLOCK_NAMES[b]}</option>)}</select>}
        </div>
        <ul className="space-y-1.5">
          {list.map((e) => <li key={e.id} className="flex gap-1.5"><button className={`min-h-13 flex-1 rounded-lg px-3 py-1.5 text-left ${e.id === item?.ex ? "bg-ink text-ground" : "bg-raised"}`} onClick={() => choose(e)}><span className="block text-[17px] font-medium">{e.name}</span><span className={`text-[14px] ${e.id === item?.ex ? "" : "text-dim"}`}>{note(e)}</span></button>{!e.custom && <button type="button" className="icon-btn min-h-13 bg-raised text-lift" aria-label={`How to do ${e.name}`} onClick={() => setDemo(e)}><Icon n="play" size={18} /></button>}</li>)}
        </ul>
        {demo && <DemoSheet ex={demo} onClose={() => setDemo(null)} />}
        {query && !all.some((e) => e.name.toLowerCase() === query) && <button className="btn w-full" onClick={create}><Icon n="plus" size={18} />Create "{q.trim()}" under {PATTERN_NAMES[pattern]}</button>}
      </div>
    </Sheet>
  );
}
