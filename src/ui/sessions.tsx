import { useState } from "react";
import { addDays, dayShort, monthDay, todayKey, weekDays, weekOf } from "../domain/dates";
import { SESSION_NAMES, SESSION_SHORT } from "../domain/defaults";
import { conflictsFor, isRun } from "../domain/engine";
import type { AppState, Session, SessionLog, SessionType, TimeSlot } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Icon, Seg, Sheet, sessionColor } from "./kit";
import { nameOf } from "./names";
import { shareWorkout } from "./share";
import { CarrySheet } from "./carry";
import { LiftSummary, WorkoutSheet, setsDone } from "./workout";
import { starterItems } from "../domain/program";
import type { LiftType } from "../domain/types";

const num = (v: string) => { const n = parseFloat(v.replace(",", ".")); return Number.isFinite(n) && n >= 0 ? n : undefined; };
export { nameOf };
export const targetLine = (s: Session) =>
  [s.miles && `${s.miles} mi`, s.pace, s.hr && (/\d/.test(s.hr) ? `${s.hr} bpm` : `${s.hr} HR`)].filter(Boolean).join("  ·  ");

/** Text field that keeps its own draft and commits on blur, so decimals type cleanly. */
function LogField({ label, value, onCommit, text }: { label: string; value?: string | number; onCommit: (v: string) => void; text?: boolean }) {
  const [draft, setDraft] = useState(String(value ?? ""));
  return (
    <label className="block text-[13px] text-dim">{label}
      <input className="field mt-1 text-ink" inputMode={text ? "text" : "decimal"} value={draft}
        onChange={(e) => setDraft(e.target.value)} onBlur={() => onCommit(draft.trim())} />
    </label>
  );
}

export function SessionCard({ s, onEdit, onMove }: { s: Session; onEdit: () => void; onMove: () => void }) {
  const { app } = useStore();
  const [open, setOpen] = useState(false);
  const log = s.log ?? {};
  const setLog = (p: SessionLog) => {
    const cur = P.sessionsOn(store.get().app, s.date).find((x) => x.id === s.id) ?? s;
    store.set(P.updateSession(store.get().app, { ...cur, log: { ...cur.log, ...p } }));
  };
  const actual = [log.miles && `${log.miles} mi`, log.pace && `${log.pace}/mi`, log.hr && `${log.hr} bpm`, log.cadence && `${log.cadence} spm`].filter(Boolean).join("  ·  ");
  const flags = conflictsFor([s], P.sessionsOn(app, addDays(s.date, 1)));
  const run = isRun(s);
  // Every working set checked off. Warm-ups don't hold it back.
  const finished = !run && setsDone(s) > 0 && P.unfinished(s).length === 0;
  return (
    <article className="overflow-hidden rounded-xl bg-panel">
      <div className="flex items-start gap-1 pt-3 pr-1 pl-4">
        <div className="flex-1">
          <div className="text-[15px] font-semibold" style={{ color: sessionColor(s.type) }}>{s.time} {run ? "run" : s.type === "mobility" ? "mobility" : "lift"}{s.shared && <span className="font-normal text-dim"> · shared with you</span>}</div>
          <h3 className="text-[28px]">{nameOf(s)}</h3>
          {targetLine(s) && <p className="mt-1 font-display text-xl font-medium">{targetLine(s)}</p>}
          {s.notes && <p className="mt-1 text-[15px] text-dim">{s.notes}</p>}
          {!run && <LiftSummary s={s} />}
          {actual && <p className="mt-1.5 text-[15px]"><span className="text-dim">Actual </span>{actual}</p>}
        </div>
        <Check on={!!log.done} label={`${SESSION_NAMES[s.type]} completed`} onClick={() => setLog({ done: !log.done })} />
      </div>
      {flags.map((f) => <Flag key={f} text={f} className="mx-4 mt-2" />)}
      <div className="flex gap-1 px-2 pt-1 pb-2">
        <button className="btn bg-transparent px-2" onClick={onMove}><Icon n="move" size={18} />Move</button>
        <button className="btn bg-transparent px-2" onClick={onEdit}><Icon n="edit" size={18} />Edit</button>
        <button className="icon-btn text-ink" aria-label={`Share ${nameOf(s)} with a training partner`} onClick={() => void shareWorkout(s)}><Icon n="share" size={20} /></button>
        {!run && <button className={`btn ml-auto ${finished ? "bg-greens/15 text-greens" : "bg-ink text-ground"}`} onClick={() => setOpen(true)}>{finished ? "Review" : setsDone(s) ? "Continue" : "Start"}</button>}
        {run && <button className="btn ml-auto bg-transparent px-2" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close log" : "Log run"}</button>}
      </div>
      {open && !run && <WorkoutSheet id={s.id} date={s.date} onClose={() => setOpen(false)} />}
      {open && run && (
        <div className="grid grid-cols-4 gap-2 px-4 pb-4">
          <LogField label="Miles" value={log.miles} onCommit={(v) => setLog({ miles: num(v), ...(num(v) ? { done: true } : {}) })} />
          <LogField label="Pace" text value={log.pace} onCommit={(v) => setLog({ pace: v || undefined })} />
          <LogField label="Avg HR" value={log.hr} onCommit={(v) => setLog({ hr: num(v) })} />
          <LogField label="Cadence" value={log.cadence} onCommit={(v) => setLog({ cadence: num(v) })} />
        </div>
      )}
    </article>
  );
}

export const Flag = ({ text, className = "" }: { text: string; className?: string }) => (
  <p className={`flex items-center gap-2 rounded-lg bg-run/20 px-2.5 py-1.5 text-[14px] text-warn ${className}`}><Icon n="warn" size={16} /><span>{text}</span></p>
);

/** Conflicts on `date` and the evening before it. */
const flagsAround = (app: AppState, date: string) =>
  [addDays(date, -1), date].flatMap((d) => conflictsFor(P.sessionsOn(app, d), P.sessionsOn(app, addDays(d, 1))));

export function MoveSheet({ s, onClose }: { s: Session; onClose: () => void }) {
  const { app } = useStore();
  const week = weekOf(s.date);
  const commit = (next: AppState, to: string) => {
    const days = P.affectedDays(s.date, to).map(dayShort).join(", ");
    store.set(next, `Moved to ${dayShort(to)}. Fueling updated: ${days}`);
    onClose();
  };
  const dayRow = (d: string) => {
    const here = P.sessionsOn(app, d);
    if (d === s.date) return (
      <li key={d} className="flex min-h-14 items-center gap-3 rounded-lg px-3 text-dim"><DayTag d={d} />Scheduled here now</li>
    );
    const room = here.length < 2;
    const flags = room ? flagsAround(P.moveSession(app, s, d), d) : [];
    return (
      <li key={d} className="rounded-lg bg-raised">
        <div className="flex min-h-14 items-center gap-3 pl-3">
          <DayTag d={d} />
          <div className="flex flex-1 flex-wrap gap-x-3 text-[15px]">
            {here.length ? here.map((x) => <span key={x.id} style={{ color: sessionColor(x.type) }}>{SESSION_SHORT[x.type]}</span>) : <span className="text-dim">Open</span>}
          </div>
          {room ? <button className="btn mr-1.5 bg-ink text-ground" onClick={() => commit(P.moveSession(app, s, d), d)}>Move here</button> : <span className="pr-3 text-[14px] text-dim">No room</span>}
        </div>
        {here.length > 0 && (
          <div className="flex flex-wrap gap-1 px-1.5 pb-1.5">
            {here.map((x) => (
              <button key={x.id} className="btn min-h-11 bg-panel text-[14px]" onClick={() => commit(P.swapSessions(app, s, x), d)}><Icon n="move" size={16} />Swap with {SESSION_SHORT[x.type]}</button>
            ))}
          </div>
        )}
        {flags.map((f) => <Flag key={f} text={f} className="mx-1.5 mb-1.5" />)}
      </li>
    );
  };
  return (
    <Sheet title={`Move ${nameOf(s)}`} onClose={onClose}>
      <ul className="space-y-1.5">{weekDays(week).map(dayRow)}</ul>
      <h3 className="mt-5 mb-2 text-xl">Next week</h3>
      <ul className="space-y-1.5">{weekDays(addDays(week, 7)).map(dayRow)}</ul>
    </Sheet>
  );
}
const DayTag = ({ d }: { d: string }) => (
  <span className="w-14 shrink-0"><b className="block font-display text-lg leading-tight font-semibold text-ink">{dayShort(d)}</b><span className="text-[13px] text-dim">{monthDay(d)}</span></span>
);

const TYPES = Object.keys(SESSION_NAMES) as SessionType[];

export function EditSheet({ s, onClose }: { s: Session; onClose: () => void }) {
  const [x, setX] = useState(s);
  const [miles, setMiles] = useState(String(s.miles ?? ""));
  const run = isRun(x);
  const final = (): Session => ({ ...x, miles: run ? num(miles) : undefined, pace: run ? x.pace : undefined, hr: run ? x.hr : undefined });
  const save = () => {
    let app = store.get().app;
    const f = final();
    const clash = P.sessionsOn(app, s.date).find((o) => o.id !== s.id && o.time === f.time);
    if (clash) app = P.updateSession(app, { ...clash, time: s.time === f.time ? (f.time === "AM" ? "PM" : "AM") : s.time });
    store.set(P.updateSession(app, f), "Session saved");
    onClose();
  };
  const setType = (type: SessionType) => {
    const t = store.get().app.core.targets[type];
    setX({ ...s, miles: undefined, pace: undefined, hr: undefined, notes: undefined, title: undefined, slot: undefined, block: undefined, ...t, type, time: x.time, items: isRun({ type }) ? undefined : type === s.type ? s.items : starterItems(type as LiftType, store.get().app.core.profile) });
    setMiles(String(t.miles ?? ""));
  };
  const makeDefault = () => {
    const f = final();
    const app = store.get().app;
    store.set(P.patchCore(app, { targets: { ...app.core.targets, [f.type]: { miles: f.miles, pace: f.pace, hr: f.hr, notes: f.notes } } }), `New ${SESSION_NAMES[f.type]} default saved`);
  };
  return (
    <Sheet title="Edit session" onClose={onClose}>
      <div className="space-y-3">
        <label className="block text-[14px] text-dim">Type
          <select className="field mt-1 text-ink" value={x.type} onChange={(e) => setType(e.target.value as SessionType)}>
            {TYPES.map((t) => <option key={t} value={t}>{SESSION_NAMES[t]}</option>)}
          </select>
        </label>
        <Seg label="Time of day" value={x.time} options={[["AM", "Morning"], ["PM", "Afternoon"]]} onChange={(time: TimeSlot) => setX({ ...x, time })} />
        {run && (
          <div className="grid grid-cols-3 gap-2">
            <label className="text-[14px] text-dim">Miles<input className="field mt-1 text-ink" inputMode="decimal" value={miles} onChange={(e) => setMiles(e.target.value)} /></label>
            <label className="text-[14px] text-dim">Pace<input className="field mt-1 text-ink" placeholder="9:30/mi" value={x.pace ?? ""} onChange={(e) => setX({ ...x, pace: e.target.value || undefined })} /></label>
            <label className="text-[14px] text-dim">HR<input className="field mt-1 text-ink" placeholder="140–150" value={x.hr ?? ""} onChange={(e) => setX({ ...x, hr: e.target.value || undefined })} /></label>
          </div>
        )}
        <label className="block text-[14px] text-dim">Notes
          <textarea className="field mt-1 py-2.5 text-ink" rows={3} value={x.notes ?? ""} onChange={(e) => setX({ ...x, notes: e.target.value })} />
        </label>
        <button className="btn-main w-full" onClick={save}>Save session</button>
        <div className="flex flex-wrap gap-2">
          <button className="btn flex-1" onClick={makeDefault}>Use as default for this type</button>
          <button className="btn text-warn" onClick={() => { store.set(P.deleteSession(store.get().app, s), `${nameOf(s)} removed`); onClose(); }}>Remove</button>
        </div>
      </div>
    </Sheet>
  );
}

export function AddSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { app } = useStore();
  const [src, setSrc] = useState<P.LiftChoice | null>(null);
  const top = P.pickUp(app, date, todayKey());
  const mine = P.liftChoices(app, date, todayKey()).filter((c) => c.s.id !== top?.s.id);
  const more = P.libraryChoices(app, date, todayKey());
  const full = P.sessionsOn(app, date).length >= 2;
  const about = ({ s, from }: P.LiftChoice) => {
    if (from === "library") return `${(s.items ?? []).filter((i) => i.block !== "prep").slice(0, 3).map((i) => P.exerciseOf(app, i.ex).name).join(", ")}...`;
    if (from === "plan") return "In your plan, but not on your calendar this week";
    const n = P.unfinished(s).length, day = `${dayShort(s.date)}, ${monthDay(s.date)}`;
    return P.partlyDone(s) ? `${day} · ${n} ${n === 1 ? "exercise" : "exercises"} not finished` : s.log?.done || setsDone(s) ? `${day} · done` : day;
  };
  const rows = (xs: P.LiftChoice[]) => (
    <ul className="space-y-1.5">{xs.map((c) => (
      <li key={c.from + c.s.id}><button className="flex min-h-13 w-full items-center gap-3 rounded-lg bg-raised px-3 py-1.5 text-left" onClick={() => setSrc(c)}>
        <span className="flex-1"><span className="block text-[17px] font-medium text-lift">{nameOf(c.s)}</span><span className="text-[14px] text-dim">{about(c)}</span></span><span className="text-dim"><Icon n="right" size={18} /></span></button></li>))}</ul>
  );
  const group = (title: string, types: SessionType[]) => (
    <section className="mt-5"><h3 className="mb-2 text-xl">{title}</h3>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {types.map((t) => (
          <li key={t}><button className="btn w-full justify-start" style={{ color: sessionColor(t) }}
            onClick={() => { store.set(P.addSession(store.get().app, date, t), `${SESSION_NAMES[t]} added to ${dayShort(date)}`); onClose(); }}>{SESSION_NAMES[t]}</button></li>
        ))}
      </ul>
    </section>
  );
  return (
    <Sheet title={`Add to ${dayShort(date)}`} onClose={onClose}>
      {top && <PickUpCard top={top} date={date} choose={() => setSrc({ s: top.s, from: "week" })} onDone={onClose} />}
      {mine.length > 0 && (
        <section><h3 className="mb-1 text-xl">{top ? "Your other workouts" : "Your workouts"}</h3>
          <p className="mb-2 text-[14px] text-dim">Use a whole workout or just the exercises you pick.</p>
          {rows(mine)}
        </section>
      )}
      {more.length > 0 && <section className="mt-5"><h3 className="mb-1 text-xl">Workouts from other plans</h3>
        <p className="mb-2 text-[14px] text-dim">Built for your equipment and time. Everyone has these.</p>{rows(more)}</section>}
      {full ? <p className="mt-4 text-[14px] text-dim">This day already has two workouts, so exercises you pick get added to the lift that's there.</p> : <>{group("A run", TYPES.filter((t) => isRun({ type: t })))}{group(more.length ? "Mobility" : "A ready-made workout", TYPES.filter((t) => !isRun({ type: t }) && (!more.length || t === "mobility")))}</>}
      {src && <CarrySheet src={src.s} start={date} offPlan={src.from === "plan" || src.from === "library"} onClose={() => setSrc(null)} onDone={onClose} />}
    </Sheet>
  );
}

/** First thing in Add session: what was left undone, ready to add in one tap. */
function PickUpCard({ top, date, choose, onDone }: { top: P.PickUp; date: string; choose: () => void; onDone: () => void }) {
  const { app } = useStore();
  const { s } = top, partly = P.partlyDone(s), run = top.kind === "run", miles = P.milesLeft(s);
  const into = run ? undefined : P.openLift(app, date);
  const items = run ? [] : (top.unfinished ? P.stillOpen(app, s) : (s.items ?? []).filter((i) => i.block !== "prep")).filter((i) => !into?.items?.some((t) => t.ex === i.ex));
  const when = s.date === todayKey() ? "today" : s.date === addDays(todayKey(), -1) ? "yesterday" : dayShort(s.date);
  const status = !top.unfinished ? `Your last lift, ${when}. Nothing left unfinished` : run ? (s.log?.miles ? `${s.log.miles} of ${s.miles} mi done ${when}` : `Not logged ${when}`) : partly ? `Not finished ${when}` : `Nothing checked off ${when}`;
  const add = () => {
    const cur = store.get().app;
    if (run) store.set(P.carryRun(cur, s, date), `${nameOf(s)}${miles ? `, ${miles} mi,` : ""} ${P.milesLeft(s) && s.log?.miles ? "added to" : "moved to"} ${dayShort(date)}`);
    else store.set(P.carryOver(cur, s, items.map((i) => i.id), date, into?.id), `${items.length} ${items.length === 1 ? "exercise" : "exercises"} added to ${into ? `${nameOf(into)}, ` : ""}${dayShort(date)}`);
    onDone();
  };
  if (!run && !items.length) return <p className="mb-5 text-[15px] text-dim">Everything from {nameOf(s)} is already in {into ? nameOf(into) : "this day"}.</p>;
  return (
    <section className="mb-5 rounded-xl border-2 border-ink/70 p-3.5" aria-label="Pick up where you left off">
      <h3 className="text-xl">{top.unfinished ? "Pick up where you left off" : "Do it again"}</h3>
      <p className="mt-1.5 font-display text-[24px] leading-tight font-semibold" style={{ color: sessionColor(s.type) }}>{nameOf(s)}</p>
      <p className="text-[14px] text-dim">{status}</p>
      {run ? miles > 0 && <p className="mt-2 text-[17px]">{miles} mi {s.log?.miles ? "left" : "planned"}</p>
        : <ul className="mt-2 space-y-1">{items.map((i) => { const n = P.setsLeft(i) || i.sets; return <li key={i.id} className="flex gap-3 text-[16px]"><span className="flex-1">{P.exerciseOf(app, i.ex).name}</span><span className="text-dim">{n} {n === 1 ? "set" : "sets"}</span></li>; })}</ul>}
      {into && <p className="mt-2 text-[14px] text-dim">Gets added to {nameOf(into)}, already on {dayShort(date)}.</p>}
      <button className="btn-main mt-3 w-full" onClick={add}>{run ? `${s.log?.miles ? "Add" : "Move"} to ${dayShort(date)}` : `Add ${items.length === 1 ? "it" : `all ${items.length}`} to ${dayShort(date)}`}</button>
      {!run && <button className="btn mt-2 w-full" onClick={choose}>Choose exercises</button>}
    </section>
  );
}
