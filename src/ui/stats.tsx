import { useMemo, useState, type ReactNode } from "react";
import { monthDay } from "../domain/dates";
import { MACRO_NAMES } from "../domain/defaults";
import { VOLUME } from "../domain/programRules";
import { STAT_RULES, computeStats, drift, pct, showPace, type Point, type Rate, type Stats } from "../domain/stats";
import type { Muscle } from "../domain/types";
import { useStore } from "../state/store";
import { Icon, Seg, macroColor } from "./kit";

export function StatsView({ today }: { today: string }) {
  const { app } = useStore();
  const [span, setSpan] = useState<"4" | "12">("4");
  const s = useMemo(() => computeStats(app, today, Number(span)), [app, today, span]);
  return (
    <>
      <header className="flex items-end gap-3 pb-4">
        <div className="flex-1"><h1 className="text-[38px]">Stats</h1><p className="text-[15px] text-dim">{s.hasAny ? `${monthDay(s.from)} to today` : "Nothing logged yet"}</p></div>
        <div className="w-44"><Seg label="Time range" value={span} options={[["4", "4 wk"], ["12", "12 wk"]]} onChange={setSpan} /></div>
      </header>
      {!s.hasAny ? <Unlock /> : (
        <div className="grid gap-8 md:grid-cols-2 md:items-start">
          <div className="space-y-8"><StandsOut s={s} /><Endurance s={s} /></div>
          <div className="space-y-8"><Strength s={s} /><Fuel s={s} tracking={app.core.trackAmounts} /><Body s={s} /></div>
        </div>
      )}
    </>
  );
}

const Unlock = () => (
  <div className="rounded-xl bg-panel p-5">
    <p className="mb-3">Check things off as you go and this page explains what they add up to.</p>
    <ul className="space-y-2 text-[15px] text-dim">
      <li><b className="font-semibold text-ink">Runs:</b> log pace and heart rate to see if your engine is improving.</li>
      <li><b className="font-semibold text-ink">Lifts:</b> check off sets with weights to see estimated maxes climb.</li>
      <li><b className="font-semibold text-ink">Food:</b> check off meals to see whether you fuel the days that matter.</li>
    </ul>
  </div>
);

const TONE = { good: ["check", "var(--color-greens)", "Going well"], watch: ["warn", "var(--color-warn)", "Worth a look"], info: ["today", "var(--color-dim)", "Note"] } as const;
function StandsOut({ s }: { s: Stats }) {
  return (
    <section>
      <dl className="mb-4 grid grid-cols-3 gap-2">
        <Big v={`${pct(s.sessions)}%`} l="sessions done" sub={`${s.sessions.hit} of ${s.sessions.of}`} />
        <Big v={String(s.milesTotal)} l="miles run" sub={s.longest ? `longest ${s.longest.v}` : ""} />
        <Big v={s.fuel.of ? `${pct(s.fuel)}%` : "–"} l="fuel hit" sub={s.fuelDays ? `${s.fuelDays} day${s.fuelDays === 1 ? "" : "s"} tracked` : "not tracked"} />
      </dl>
      <h2 className="mb-2 text-[26px]">What stands out</h2>
      {s.insights.length ? (
        <ul className="space-y-1.5">{s.insights.map((i) => <li key={i.text} className="flex gap-3 rounded-xl bg-panel px-4 py-3"><span className="mt-0.5 shrink-0" style={{ color: TONE[i.tone][1] }}><Icon n={TONE[i.tone][0]} size={20} /></span><span><span className="sr-only">{TONE[i.tone][2]}: </span>{i.text}</span></li>)}</ul>
      ) : <p className="rounded-xl bg-panel px-4 py-3 text-dim">Not enough logged to say anything honest yet. A couple of weeks usually does it.</p>}
    </section>
  );
}
const Big = ({ v, l, sub }: { v: string; l: string; sub: string }) => (
  <div className="flex flex-col"><dd className="m-0 font-display text-[38px] leading-none font-semibold">{v}</dd><dt className="mt-1 text-[14px]">{l}</dt><span className="text-[13px] text-dim">{sub}</span></div>
);

function Endurance({ s }: { s: Stats }) {
  const top = Math.max(1, ...s.weeks.map((w) => Math.max(w.done, w.planned)));
  const d = drift(s.beats);
  return (
    <section>
      <h2 className="mb-2 text-[26px]">Endurance</h2>
      <Card title="Miles by week" note={<span className="flex gap-4"><Key c="var(--color-run)" t="Run" /><Key c="var(--color-raised)" t="Planned" /></span>}>
        <ul className="space-y-1">{s.weeks.map((w) => (
          <li key={w.week} className="grid grid-cols-[56px_1fr_72px] items-center gap-2 text-[14px]" aria-label={`Week of ${monthDay(w.week)}: ${w.done} of ${w.planned} planned miles`}>
            <span className="text-dim">{monthDay(w.week)}</span>
            <span className="relative h-4"><span className="absolute inset-y-0 left-0 rounded-r bg-raised" style={{ width: `${(100 * w.planned) / top}%` }} /><span className="absolute inset-y-1 left-0 rounded-r bg-run" style={{ width: `${(100 * w.done) / top}%` }} /></span>
            <span className="text-right">{w.done}<span className="text-dim"> / {w.planned}</span></span>
          </li>
        ))}</ul>
      </Card>
      <Card title="Heartbeats per mile" note="Pace times heart rate on easy, medium and long runs. Lower means the same mile costs you less.">
        {s.beats.length >= 2 ? <><Line points={s.beats} color="var(--color-run)" unit="beats" />{d !== undefined && <p className="mt-2 text-[15px]">{Math.abs(d) < STAT_RULES.beatsPct ? "Holding steady." : d < 0 ? `Down ${Math.abs(Math.round(d))}%, which is the direction you want.` : `Up ${Math.round(d)}%. Hills, heat and tired legs push this up too.`}</p>}</>
          : <Need>Log pace and heart rate on {2 - s.beats.length} more steady run{s.beats.length === 1 ? "" : "s"}.</Need>}
      </Card>
      {s.fueledPace && (
        <Card title="Easy and medium pace, fueled or not" note="Only days you checked off food.">
          <dl className="grid grid-cols-2 gap-2"><Big v={showPace(s.fueledPace.fueled)} l="with a quick carb first" sub={`${s.fueledPace.nFueled} runs`} /><Big v={showPace(s.fueledPace.not)} l="without" sub={`${s.fueledPace.nNot} runs`} /></dl>
        </Card>
      )}
    </section>
  );
}

function Strength({ s }: { s: Stats }) {
  const [pick, setPick] = useState("");
  const lift = s.lifts1rm.find((l) => l.id === pick) ?? s.lifts1rm[0];
  const muscles = (Object.keys(VOLUME) as Muscle[]).filter((m) => s.setsPerWeek[m] > 0);
  return (
    <section>
      <h2 className="mb-2 text-[26px]">Strength</h2>
      <Card title="Estimated max" note="What you could likely lift once, worked out from your logged sets.">
        {!lift ? <Need>Check off sets with a weight and reps.</Need> : (
          <>
            <select className="field mb-3" aria-label="Lift" value={lift.id} onChange={(e) => setPick(e.target.value)}>{s.lifts1rm.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            <p className="mb-2"><b className="font-display text-[34px] leading-none font-semibold">{lift.points[lift.points.length - 1].v} lb</b>{lift.points.length > 1 && <span className="text-dim"> {lift.change === 0 ? "no change" : `${lift.change > 0 ? "up" : "down"} ${Math.abs(lift.change)} lb`} over {lift.points.length} sessions</span>}</p>
            {lift.points.length > 1 ? <Line key={lift.id} points={lift.points} color="var(--color-lift)" unit="lb" /> : <Need>One more session shows a trend.</Need>}
          </>
        )}
      </Card>
      {muscles.length > 0 && (
        <Card title="Hard sets done per week" note={<span className="flex flex-wrap gap-x-4"><Key c="var(--color-lift)" t="Average" /><Key c="var(--color-raised)" t="Growth range" /></span>}>
          <ul className="space-y-1.5">{muscles.map((m) => { const r = VOLUME[m], x = s.setsPerWeek[m], w = (n: number) => `${Math.min(100, (100 * n) / 30)}%`; return (
            <li key={m} className="grid grid-cols-[84px_1fr_78px] items-center gap-2 text-[14px]"><span>{r.name}</span>
              <span className="relative h-4" aria-hidden="true"><span className="absolute inset-y-0 rounded bg-raised" style={{ left: w(r.min), width: w(r.max - r.min) }} /><span className="absolute inset-y-1 left-0 rounded-r bg-lift" style={{ width: w(x) }} /></span>
              <span className="text-right">{x}<span className="text-dim"> {x < r.min ? "low" : x > r.max ? "high" : "in range"}</span></span></li>); })}</ul>
        </Card>
      )}
    </section>
  );
}

function Fuel({ s, tracking }: { s: Stats; tracking: boolean }) {
  return (
    <section>
      <h2 className="mb-2 text-[26px]">Fuel</h2>
      {!s.fuelDays ? <Card title="Fueling"><Need>Check off meals on the Today tab.</Need></Card> : (
        <>
          {s.moments.length > 0 && <Card title="The meals that matter most" note="Counted only on days you checked off food."><ul className="space-y-3">{s.moments.map((m) => <RateRow key={m.id} name={m.name} r={m.rate} c="var(--color-complex)" />)}</ul></Card>}
          <Card title="By food type" note={s.fuelDays < STAT_RULES.minFuelDays ? "Early days, so read this loosely." : undefined}><ul className="space-y-3">{s.byMacro.map((m) => <RateRow key={m.macro} name={MACRO_NAMES[m.macro]} r={m.rate} c={macroColor(m.macro)} />)}</ul></Card>
          {s.topFoods.length > 0 && <Card title="What you actually eat" note={`Different foods eaten from the greens list: ${s.plants}.`}><ul className="flex flex-wrap gap-1.5">{s.topFoods.map((f) => <li key={f.name} className="rounded-lg bg-raised px-3 py-2 text-[15px]">{f.name} <span className="text-dim">x{f.count}</span></li>)}</ul></Card>}
          {tracking && s.amounts.length > 0 && <Card title="Amounts recorded"><ul className="divide-y divide-line text-[15px]">{s.amounts.map((a) => <li key={a.name} className="flex gap-3 py-2"><span className="flex-1">{a.name}</span><span className="text-right text-dim">{a.total}</span></li>)}</ul></Card>}
        </>
      )}
      {s.doses.of > 0 && <Card title="Supplements" note="On days you checked off at least one."><ul><RateRow name="Taken as planned" r={s.doses} c="var(--color-electrolytes)" /></ul></Card>}
    </section>
  );
}

function Body({ s }: { s: Stats }) {
  if (s.weight.length < 2) return null;
  const d = (p: Point[]) => { const x = Math.round((p[p.length - 1].v - p[0].v) * 10) / 10; return x === 0 ? "unchanged" : `${x > 0 ? "up" : "down"} ${Math.abs(x)} lb`; };
  return (
    <section>
      <h2 className="mb-2 text-[26px]">Body</h2>
      <Card title="Weight" note={s.lean.length > 1 ? `Since your first check-in: weight ${d(s.weight)}, lean mass ${d(s.lean)}.` : `Since your first check-in: ${d(s.weight)}.`}><Line points={s.weight} color="var(--color-protein)" unit="lb" /></Card>
    </section>
  );
}

/* ---------- pieces ---------- */
const Card = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <div className="mb-2 rounded-xl bg-panel p-4"><h3 className="text-xl">{title}</h3>{note && <div className="mt-0.5 text-[14px] text-dim">{note}</div>}<div className="mt-3">{children}</div></div>
);
const Need = ({ children }: { children: ReactNode }) => <p className="text-[15px] text-dim">{children}</p>;
const Key = ({ c, t }: { c: string; t: string }) => <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm" style={{ background: c }} />{t}</span>;
const RateRow = ({ name, r, c }: { name: string; r: Rate; c: string }) => (
  <li className="text-[15px]"><div className="flex"><span className="flex-1">{name}</span><span>{pct(r)}% <span className="text-dim">({r.hit} of {r.of})</span></span></div><div className="mt-1 h-2 rounded bg-raised"><div className="h-2 rounded" style={{ width: `${pct(r)}%`, background: c }} /></div></li>
);

/** One series over time. Tap or drag to read a point; the numbers are listed underneath for everyone else. */
function Line({ points, color, unit }: { points: Point[]; color: string; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  const W = 340, H = 130, L = 6, R = 6, T = 14, B = 22;
  const t = points.map((p) => Date.parse(p.date)), t0 = t[0], t1 = t[t.length - 1];
  const vs = points.map((p) => p.v), min = Math.min(...vs), max = Math.max(...vs), pad = Math.max((max - min) * 0.15, max * 0.01, 0.5);
  const x = (i: number) => L + ((W - L - R) * (t1 === t0 ? 0.5 : (t[i] - t0) / (t1 - t0)));
  const y = (v: number) => T + (H - T - B) * (1 - (v - min + pad) / (max - min + 2 * pad));
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W; let k = 0; points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(k) - px)) k = i; }); setAt(k); };
  const i = at ?? points.length - 1;
  return (
    <div className="max-w-xl">
      <p className="text-[14px]" aria-live="off"><b className="font-semibold">{points[i].v} {unit}</b> <span className="text-dim">{monthDay(points[i].date)}</span></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y" role="img" aria-label={`From ${vs[0]} to ${vs[vs.length - 1]} ${unit}, ${monthDay(points[0].date)} to ${monthDay(points[points.length - 1].date)}`} onPointerDown={move} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--color-line)" />
        {at !== null && <line x1={x(i)} x2={x(i)} y1={T - 6} y2={H - B} stroke="var(--color-dim)" strokeWidth="1" />}
        <polyline points={points.map((p, k) => `${x(k)},${y(p.v)}`).join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, k) => (k === i || points.length <= 8) && <circle key={k} cx={x(k)} cy={y(p.v)} r={k === i ? 5 : 3.5} fill={color} stroke="var(--color-panel)" strokeWidth="2" />)}
        <text x={L} y={H - 6} fontSize="12" fill="var(--color-dim)">{monthDay(points[0].date)}</text>
        <text x={W - R} y={H - 6} fontSize="12" textAnchor="end" fill="var(--color-dim)">{monthDay(points[points.length - 1].date)}</text>
      </svg>
      <details className="mt-1 text-[14px]"><summary className="min-h-9 cursor-pointer text-dim">All readings</summary><ul className="columns-2 gap-6">{points.map((p) => <li key={p.date} className="flex"><span className="flex-1 text-dim">{monthDay(p.date)}</span>{p.v}</li>)}</ul></details>
    </div>
  );
}
