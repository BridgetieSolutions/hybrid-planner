import { useState } from "react";
import { dayShort, monthDay, todayKey, weekOf } from "../domain/dates";
import { leanMass, proteinRange } from "../domain/body";
import { blockName, locate, totalWeeks, volume, weeksUntil } from "../domain/program";
import { EVENTS, GOALS, KINDS, VOLUME } from "../domain/programRules";
import type { Muscle, Session } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Brand, Icon, Seg, Sheet } from "./kit";
import { Timeline } from "./setup";
import { StatsView } from "./stats";
import { setsDone } from "./workout";
import { MaxList } from "./maxes";

type PlanProps = { today: string; setup: () => void; openLift: (s: Session) => void };
export function PlanTab(props: PlanProps) {
  const [view, setView] = useState<"plan" | "stats">("plan");
  return (
    <>
      <div data-tour="plan" className="mx-auto mb-4 max-w-md"><Seg label="Plan or stats" value={view} options={[["plan", "Plan"], ["stats", "Stats"]]} onChange={(v) => { setView(v); window.scrollTo(0, 0); }} /></div>
      {view === "plan" ? <PlanView {...props} /> : <StatsView today={props.today} />}
    </>
  );
}

function PlanView({ today, setup, openLift }: PlanProps) {
  const { app } = useStore();
  const [weigh, setWeigh] = useState(false);
  const { program: g, profile: p } = app.core;
  if (!g || !p) return (
    <div className="mx-auto max-w-2xl"><h1 className="pb-3 text-[38px]">Plan</h1>
      <div className="rounded-xl bg-panel p-5"><p className="mb-4 text-dim">Answer a few questions and get a full plan: training blocks, lifts, sets, reps and runs built around your goal.</p><button className="btn-main w-full" onClick={setup}>Build my plan</button></div></div>
  );
  const week = weekOf(today);
  const at = locate(g, week);
  const b = at && g.blocks[at.block];
  const easy = !!b && !!at && b.deload && at.week === b.weeks - 1;
  const lifts = P.weekSessions(app, week).filter((s) => s.items?.length && s.type !== "mobility").sort((a, c) => a.date.localeCompare(c.date));
  const v = volume(lifts.flatMap((s) => s.items!), app.core.exercises);
  const [lo, hi] = proteinRange(p);
  const main = lifts.flatMap((s) => s.items!).find((i) => i.block === "main");
  const body = app.core.body;
  const latest = body.at(-1);
  return (
    <>
      <header className="flex items-end gap-2 pb-4"><div className="flex-1"><h1 className="text-[38px]">Plan</h1><p className="text-[15px] text-dim">{g.event ? `${EVENTS[g.event].name}, ${monthDay(g.eventDate!)}` : GOALS[g.goal].name}</p></div><button className="btn" onClick={setup}>Change plan</button></header>
      <div className="grid gap-7 md:grid-cols-2 md:items-start">
        <div className="space-y-7">
          <section>
            <Timeline g={g} now={at && !at.finished ? at.index : -1} />
            {!at ? <p className="mt-3">Starts {dayShort(g.start)}, {monthDay(g.start)}.</p> : at.finished ? (
              <div className="mt-3 rounded-xl bg-panel p-4"><p className="mb-3">This plan is finished. You're holding at its starting level until you set up the next one.</p><button className="btn-main w-full" onClick={setup}>Build the next plan</button></div>
            ) : (
              <div className="mt-3">
                <h2 className="text-[28px]">{blockName(g, at.block)}, week {at.week + 1} of {b!.weeks}</h2>
                <p className="mt-1 text-[15px] text-dim">{easy ? "Easy week. Half the sets, lighter weight. This is where the last few weeks turn into progress, so don't skip it." : KINDS[b!.kind].why}</p>
                <p className="mt-2 text-[15px]">Week {at.index + 1} of {totalWeeks(g)}{g.eventDate && `, ${weeksUntil(week, g.eventDate) - 1} to go`}.{main?.left !== undefined && ` Main lifts: stop with ${main.left} good rep${main.left === 1 ? "" : "s"} left.`}</p>
              </div>
            )}
          </section>
          {lifts.length > 0 && (
            <section><h2 className="mb-2 text-[26px]">This week's lifts</h2>
              <ul className="space-y-1.5">{lifts.map((s) => { const total = s.items!.reduce((n, i) => n + i.sets, 0); return (
                <li key={s.id}><button className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-panel px-4 py-2 text-left" onClick={() => openLift(s)}><span className="w-10 font-display text-lg font-semibold">{dayShort(s.date)}</span><span className="flex-1"><span className="block font-medium text-lift">{s.title}</span><span className="text-[14px] text-dim">{s.items!.length} exercises, {setsDone(s)} of {total} sets done</span></span><span className="text-dim"><Icon n="right" size={18} /></span></button></li>); })}</ul>
              <p className="mt-2 text-[14px] text-dim">Open any day to swap lifts or change sets and reps.</p>
            </section>
          )}
        </div>
        <div className="space-y-7">
          <MaxList today={today} />
          {lifts.length > 0 && (
            <section><h2 className="text-[26px]">Hard sets by muscle</h2>
              <p className="mb-3 text-[14px] text-dim">Planned this week. The lighter band is where most people grow and still recover. Running covers part of the leg work.</p>
              <ul className="space-y-2">{(Object.keys(VOLUME) as Muscle[]).map((m) => { const r = VOLUME[m]; const x = v[m]; const pc = (n: number) => `${Math.min(100, (100 * n) / 30)}%`; return (
                <li key={m} className="grid grid-cols-[88px_1fr_34px] items-center gap-2 text-[15px]" aria-label={`${r.name}: ${x} sets, range ${r.min} to ${r.max}`}><span>{r.name}</span>
                  <span className="relative h-4 rounded bg-panel"><span className="absolute inset-y-0 rounded bg-raised" style={{ left: pc(r.min), width: pc(r.max - r.min) }} /><span className="absolute inset-y-1 left-0 rounded-full" style={{ width: pc(x), background: x > r.max ? "var(--color-run)" : "var(--color-lift)" }} /></span>
                  <span className="text-right font-display text-lg font-medium">{Math.round(x * 2) / 2}</span></li>); })}</ul>
            </section>
          )}
          <section data-tour="body"><div className="mb-2 flex items-center"><h2 className="flex-1 text-[26px]">Body</h2><button className="btn" onClick={() => setWeigh(true)}>Check in</button></div>
            <div className="rounded-xl bg-panel p-4"><p><b className="font-display text-[28px] font-semibold">{p.weightLb} lb</b>{p.bodyFat !== undefined && <span className="text-dim"> at {p.bodyFat}% body fat, {leanMass(p.weightLb, p.bodyFat)} lb lean</span>}</p><p className="mt-1 text-[15px]">Protein: {lo}–{hi} g a day, 20 to 40 g at a time.</p>
              {body.length > 1 && <ul className="mt-3 space-y-0.5 text-[15px] text-dim">{[...body].reverse().slice(0, 6).map((e) => <li key={e.date} className="flex"><span className="w-20">{monthDay(e.date)}</span><span>{e.weightLb} lb{e.bodyFat !== undefined && `, ${e.bodyFat}%`}</span></li>)}</ul>}</div>
          </section>
          <section className="text-[14px] text-dim"><h2 className="mb-1 text-xl text-ink">How it's built</h2><p>Your plan runs in blocks of 3 to 5 weeks, each with one job. Weekly set ranges, sets that climb, stopping short of failure and easy weeks follow work published by Dr. Mike Israetel. Movement patterns, stance variety and the order of each session follow Dr. Pat Davidson. Built from public summaries of their work, not affiliated with or endorsed by either. General guidance, not medical advice.</p><Brand /></section>
        </div>
      </div>
      {weigh && latest && <CheckIn onClose={() => setWeigh(false)} />}
    </>
  );
}

function CheckIn({ onClose }: { onClose: () => void }) {
  const { app } = useStore();
  const p = app.core.profile!;
  const [w, setW] = useState(String(p.weightLb));
  const [bf, setBf] = useState(p.bodyFat === undefined ? "" : String(p.bodyFat));
  const weight = parseFloat(w), fat = parseFloat(bf);
  const ok = weight >= 80 && weight <= 500 && (bf.trim() === "" || (fat >= 3 && fat <= 60));
  const save = () => {
    const e = { date: todayKey(), weightLb: weight, ...(bf.trim() ? { bodyFat: fat } : {}) };
    store.set(P.patchCore(app, { profile: { ...p, weightLb: weight, bodyFat: bf.trim() ? fat : undefined }, body: [...app.core.body.filter((x) => x.date !== e.date), e] }), "Check-in saved");
    onClose();
  };
  return (
    <Sheet title="Check in" onClose={onClose}><form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok) save(); }}>
      <div className="grid grid-cols-2 gap-2"><label className="text-[14px] text-dim">Weight, lb<input className="field mt-1 text-ink" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></label><label className="text-[14px] text-dim">Body fat %, optional<input className="field mt-1 text-ink" inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} /></label></div>
      <button className="btn-main w-full" disabled={!ok}>Save</button></form></Sheet>
  );
}
export const programWeekLabel = (app: ReturnType<typeof store.get>["app"], week: string) => {
  const g = app.core.program; const at = g && locate(g, week);
  if (!g || !at || at.finished) return "";
  const b = g.blocks[at.block];
  return `${blockName(g, at.block)} ${at.week + 1}/${b.weeks}${b.deload && at.week === b.weeks - 1 ? ", easy week" : ""}`;
};
