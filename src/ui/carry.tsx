import { useState } from "react";
import { addDays, dayShort, monthDay, todayKey } from "../domain/dates";
import { conflictsFor } from "../domain/engine";
import type { Session } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Icon, Seg, Sheet } from "./kit";
import { nameOf } from "./names";

/** Bring exercises from one workout to another day. Unfinished ones start picked. */
export function CarrySheet({ src, start, offPlan, onClose, onDone }: { src: Session; start: string; offPlan?: boolean; onClose: () => void; onDone: () => void }) {
  const { app } = useStore();
  const partly = P.partlyDone(src), items = src.items ?? [];
  const [ids, setIds] = useState(() => {
    const target = P.openLift(app, start)?.items ?? [], open = partly ? P.stillOpen(app, src) : items;
    return open.filter((i) => !target.some((t) => t.ex === i.ex)).map((i) => i.id);
  });
  const [date, setDate] = useState(start);
  const [join, setJoin] = useState(true);
  const [move, setMove] = useState(false);
  const there = P.sessionsOn(app, date), lift = P.openLift(app, date), full = there.length >= 2;
  const into = lift && (join || full) ? lift : undefined;
  const base = todayKey(), canMove = !offPlan && src.date >= base && !src.log?.done && !items.some((i) => P.setsLeft(i) < i.sets) && ids.length === items.length;
  const days = [...new Set([start, ...Array.from({ length: 7 }, (_, k) => addDays(base, k))])].filter((d) => offPlan || d !== src.date).sort();
  const warn = conflictsFor([...there, src], P.sessionsOn(app, addDays(date, 1)));
  const toggle = (id: string) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const save = () => {
    const cur = store.get().app;
    store.set(P.carryOver(cur, P.sessionsOn(cur, src.date).find((x) => x.id === src.id) ?? src, ids, date, into?.id, move && canMove), `${ids.length} ${ids.length === 1 ? "exercise" : "exercises"} added to ${into ? `${nameOf(into)}, ` : ""}${dayShort(date)}`);
    onDone();
  };
  return (
    <Sheet title={nameOf(src)} onClose={onClose}>
      <p className="mb-2 text-[15px] text-dim">{src.id.startsWith("lib-") ? "Built for you" : offPlan ? "From your plan" : `From ${dayShort(src.date)}, ${monthDay(src.date)}`}. {partly ? "What you didn't finish is picked for you, and that day stays as it is." : "Uncheck anything you don't want."}</p>
      <ul className="mb-4 divide-y divide-line rounded-lg bg-raised">
        {items.map((i) => { const left = P.setsLeft(i), name = P.exerciseOf(app, i.ex).name, on = ids.includes(i.id); return (
          <li key={i.id} className="flex min-h-12 items-center pl-1"><Check square on={on} label={name} onClick={() => toggle(i.id)} />
            <button type="button" tabIndex={-1} aria-hidden="true" className="flex flex-1 items-center gap-2 py-2 pr-3 text-left" onClick={() => toggle(i.id)}><span className="flex-1 text-[16px]">{name}</span><span className="text-[14px] text-dim">{into?.items?.some((t) => t.ex === i.ex) ? `Already on ${dayShort(date)}` : !left ? `Done, ${i.sets} ${i.sets === 1 ? "set" : "sets"}` : left < i.sets ? `${left} of ${i.sets} sets left` : `${i.sets} ${i.sets === 1 ? "set" : "sets"}`}</span></button></li>); })}
      </ul>
      <h3 className="mb-1.5 text-xl">Which day</h3>
      <div className="mb-4 grid grid-cols-4 gap-1.5" role="group" aria-label="Which day">
        {days.map((d) => { const xs = P.sessionsOn(app, d), ok = xs.length < 2 || !!P.openLift(app, d); return <button key={d} type="button" aria-pressed={d === date} disabled={!ok} onClick={() => setDate(d)} className={`min-h-12 rounded-lg text-[15px] font-medium ${d === date ? "bg-ink text-ground" : "bg-raised"} disabled:opacity-40`}>{dayShort(d)} {Number(d.slice(8))}</button>; })}
      </div>
      {lift && !full && <div className="mb-4"><p className="mb-1.5 text-[15px]">{dayShort(date)} already has {nameOf(lift)}</p>
        <Seg label="How to add it" value={join ? "join" : "own"} options={[["join", "Add to it"], ["own", "Separate workout"]]} onChange={(v) => setJoin(v === "join")} /></div>}
      {lift && full && <p className="mb-4 text-[15px]">{dayShort(date)} is full, so these get added to {nameOf(lift)}.</p>}
      {canMove && <div className="mb-3 flex items-center rounded-lg bg-raised pr-3"><Check square on={move} label={`Also take it off ${dayShort(src.date)}`} onClick={() => setMove(!move)} /><span className="flex-1 py-2 text-[15px]">Also take it off {dayShort(src.date)}</span></div>}
      {warn.map((w) => <p key={w} className="mb-3 flex items-center gap-2 rounded-lg bg-run/20 px-2.5 py-2 text-[14px] text-warn"><Icon n="warn" size={16} /><span>{w}</span></p>)}
      <button className="btn-main w-full" disabled={!ids.length || (full && !lift)} onClick={save}>{ids.length ? `Add ${ids.length} to ${dayShort(date)}` : "Pick at least one"}</button>
    </Sheet>
  );
}
