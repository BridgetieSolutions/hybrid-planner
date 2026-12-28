import { useState, type ReactNode } from "react";
import { addDays, dayLong, monthDay, todayKey, weekOf } from "../domain/dates";
import { navyBodyFat, proteinRange } from "../domain/body";
import { blockName, buildProgram, weeksUntil } from "../domain/program";
import { EVENTS, GOALS, KINDS } from "../domain/programRules";
import type { Equipment, EventId, Experience, GoalId, Limit, Profile, Program } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Brand, Icon, Seg } from "./kit";

const DRAFT = "hybrid-planner-setup";
interface Draft {
  step: number; goal?: GoalId; event?: EventId; eventDate: string;
  sex?: "male" | "female"; age: string; ft: string; inch: string; weight: string;
  bf: string; bfWay: "tape" | "look" | "know" | "skip"; neck: string; waist: string; hip: string;
  experience?: Experience; longestRun: string; easyPace: string;
  days: number[]; longDay: number; lifts?: number; runs?: number; time: "AM" | "PM"; doubles: boolean; minutes: number; mobility: boolean;
  equipment?: Equipment; limits: Limit[]; start: "this" | "next";
}
const blank: Draft = { step: 0, eventDate: "", age: "", ft: "", inch: "", weight: "", bf: "", bfWay: "tape", neck: "", waist: "", hip: "", longestRun: "", easyPace: "9:30", days: [0, 1, 2, 3, 4, 5, 6], longDay: 6, time: "AM", doubles: true, minutes: 60, mobility: true, limits: [], start: "this" };

function initial(p: Profile | null): Draft {
  try { const d = localStorage.getItem(DRAFT); if (d) return { ...blank, ...JSON.parse(d) }; } catch { /* fresh start */ }
  if (!p) return blank;
  return { ...blank, goal: p.goal, event: p.event, eventDate: p.eventDate ?? "", sex: p.sex, age: String(p.age), ft: String(Math.floor(p.heightIn / 12)), inch: String(p.heightIn % 12), weight: String(p.weightLb), bf: p.bodyFat ? String(p.bodyFat) : "", bfWay: p.bodyFat ? "know" : "skip",
    experience: p.experience, longestRun: String(p.longestRun), easyPace: p.easyPace, days: p.days, longDay: p.longDay, lifts: p.lifts, runs: p.runs, time: p.time, doubles: p.doubles, minutes: p.minutes, mobility: p.mobility, equipment: p.equipment, limits: p.limits };
}

const LOOK: Record<"male" | "female", [number, string][]> = {
  male: [[12, "Abs clearly visible"], [16, "Outline of abs, some veins in the arms"], [21, "Flat stomach, little definition"], [26, "Soft around the waist"], [32, "Waist clearly wider than hips"]],
  female: [[19, "Muscle lines clearly visible"], [23, "Some definition in arms and abs"], [28, "Smooth, little definition"], [33, "Soft at hips and waist"], [39, "Rounder all over"]],
};
const EXPERIENCE: [Experience, string, string][] = [
  ["new", "New to lifting", "Under 6 months of steady training"], ["returning", "Coming back", "Trained before, off for 3 months or more"],
  ["regular", "Regular", "Training steadily for 6 months to 3 years"], ["advanced", "Advanced", "3+ years, comfortable with barbell lifts"],
];
const EQUIP: [Equipment, string, string][] = [["gym", "Full gym", "Barbells, cables, machines"], ["db", "Dumbbells + bench", "Home or hotel setup"], ["bw", "Bodyweight", "Bands and a pull-up bar at most"]];
const LIMITS: [Limit, string][] = [["back", "Low back"], ["hip", "Hips"], ["knee", "Knees"], ["shoulder", "Shoulders"]];
const DOW = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const n = (s: string) => parseFloat(s.replace(",", "."));
const inRange = (s: string, a: number, b: number) => n(s) >= a && n(s) <= b;
const heightOf = (d: Draft) => n(d.ft) * 12 + (n(d.inch) || 0);
const bodyFatOf = (d: Draft): number | undefined => {
  if (d.bfWay === "tape") return (d.sex && navyBodyFat(d.sex, heightOf(d), n(d.neck), n(d.waist), n(d.hip))) || undefined;
  return d.bfWay === "skip" || !inRange(d.bf, 3, 60) ? undefined : n(d.bf);
};

function Choice({ on, onClick, title, sub }: { on: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left ${on ? "bg-ink text-ground" : "bg-panel"}`}>
      <span className="flex-1"><span className="block text-[17px] leading-snug font-medium">{title}</span>{sub && <span className={`block text-[14px] ${on ? "" : "text-dim"}`}>{sub}</span>}</span>
      {on && <Icon n="check" size={20} />}
    </button>
  );
}
const Label = ({ t, hint, children }: { t: string; hint?: string; children: ReactNode }) => (
  <div><h3 className="text-[21px]">{t}</h3>{hint && <p className="mt-0.5 text-[14px] text-dim">{hint}</p>}<div className="mt-2">{children}</div></div>
);
function Num({ label, value, set, ph, text }: { label: string; value: string; set: (v: string) => void; ph?: string; text?: boolean }) {
  return <label className="block text-[14px] text-dim">{label}<input className="field mt-1 bg-panel text-ink" inputMode={text ? "text" : "decimal"} placeholder={ph} value={value} onChange={(e) => set(e.target.value)} /></label>;
}

export function Setup({ onDone }: { onDone: () => void }) {
  const { app } = useStore();
  const [d, setD] = useState<Draft>(() => initial(app.core.profile));
  const today = todayKey();
  const put = (p: Partial<Draft>) => setD((o) => { const x = { ...o, ...p }; try { localStorage.setItem(DRAFT, JSON.stringify(x)); } catch { /* keep going */ } return x; });
  const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* fine */ } };

  const goal = d.goal ? GOALS[d.goal] : undefined;
  const meet = d.event === "meet";
  const lifts = d.lifts ?? (meet ? 4 : goal?.lifts ?? 3);
  const runs = d.runs ?? (meet ? 1 : goal?.runs ?? 3);
  const start = d.start === "this" ? weekOf(today) : addDays(weekOf(today), 7);
  const bf = bodyFatOf(d);
  const dateOk = d.goal !== "event" || (/^\d{4}-\d\d-\d\d$/.test(d.eventDate) && d.eventDate > today && weeksUntil(start, d.eventDate) >= 1 && weeksUntil(start, d.eventDate) <= 60);

  const steps: { title: string; ok: boolean; why?: string; body: ReactNode }[] = [
    { title: "What are you training for?", ok: !!d.goal, body: (
      <div className="space-y-1.5">{(Object.keys(GOALS) as GoalId[]).map((g) => <Choice key={g} on={d.goal === g} title={GOALS[g].name} sub={GOALS[g].desc} onClick={() => put({ goal: g, lifts: undefined, runs: undefined })} />)}</div>
    ) },
    ...(d.goal === "event" ? [{ title: "Which event?", ok: !!d.event && dateOk, why: d.eventDate && !dateOk ? "Pick a future date within about a year." : undefined, body: (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-1.5">{(Object.keys(EVENTS) as EventId[]).map((e) => <Choice key={e} on={d.event === e} title={EVENTS[e].name} onClick={() => put({ event: e, lifts: undefined, runs: undefined })} />)}</div>
        <Label t="Event date" hint={d.event ? `Best with ${EVENTS[d.event].weeks}+ weeks.` : undefined}><input type="date" aria-label="Event date" className="field bg-panel" min={addDays(today, 1)} value={d.eventDate} onChange={(e) => put({ eventDate: e.target.value })} /></Label>
      </div>
    ) }] : []),
    { title: "About you", ok: !!d.sex && inRange(d.age, 18, 95) && inRange(d.ft, 4, 7) && (d.inch === "" || inRange(d.inch, 0, 11.9)) && inRange(d.weight, 80, 500), why: d.age && !inRange(d.age, 18, 95) ? "This app is built for adults, 18 and up." : undefined, body: (
      <div className="space-y-5">
        <Label t="Sex" hint="Used for the body fat formula."><Seg label="Sex" value={d.sex ?? ("" as "male")} options={[["male", "Male"], ["female", "Female"]]} onChange={(sex) => put({ sex })} /></Label>
        <div className="grid grid-cols-4 gap-2"><Num label="Age" value={d.age} set={(age) => put({ age })} /><Num label="Feet" value={d.ft} set={(ft) => put({ ft })} /><Num label="Inches" value={d.inch} set={(inch) => put({ inch })} /><Num label="Pounds" value={d.weight} set={(weight) => put({ weight })} /></div>
      </div>
    ) },
    { title: "Body fat", ok: d.bfWay === "skip" || bf !== undefined, why: d.bfWay === "tape" && d.neck && d.waist && bf === undefined ? "Those measurements don't work out. Check the tape." : undefined, body: (
      <div className="space-y-4">
        <Seg label="How to estimate" value={d.bfWay} options={[["tape", "Tape"], ["look", "By look"], ["know", "I know it"], ["skip", "Skip"]]} onChange={(bfWay) => put({ bfWay, ...(bfWay === "look" ? { bf: "" } : {}) })} />
        {d.bfWay === "tape" && <>
          <p className="text-[15px] text-dim">U.S. Navy method. Usually within 3 to 4 points. Measure in inches, relaxed, tape snug but not digging in.</p>
          <ul className="list-disc space-y-1 pl-5 text-[15px]"><li>Neck: just below the Adam's apple.</li><li>{d.sex === "female" ? "Waist: the narrowest point." : "Waist: level with your belly button."}</li>{d.sex === "female" && <li>Hips: the widest point.</li>}</ul>
          <div className="grid grid-cols-3 gap-2"><Num label="Neck" value={d.neck} set={(neck) => put({ neck })} /><Num label="Waist" value={d.waist} set={(waist) => put({ waist })} />{d.sex === "female" && <Num label="Hips" value={d.hip} set={(hip) => put({ hip })} />}</div>
        </>}
        {d.bfWay === "look" && <><p className="text-[15px] text-dim">Rough, but good enough to start.</p><div className="space-y-1.5">{LOOK[d.sex ?? "male"].map(([v, t]) => <Choice key={v} on={d.bf === String(v)} title={t} sub={`About ${v}%`} onClick={() => put({ bf: String(v) })} />)}</div></>}
        {d.bfWay === "know" && <Num label="Body fat %" value={d.bf} set={(x) => put({ bf: x })} />}
        {d.bfWay === "skip" && <p className="text-[15px] text-dim">Fine. Protein will go off body weight alone.</p>}
        {bf !== undefined && d.sex && <p className="rounded-xl bg-panel p-4"><b className="font-display text-[28px] font-semibold">{bf}%</b> <span className="text-dim">body fat. Protein target: {proteinRange({ sex: d.sex, weightLb: n(d.weight), bodyFat: bf }).join("–")} g a day.</span></p>}
      </div>
    ) },
    { title: "Where are you now?", ok: !!d.experience && (runs === 0 || inRange(d.longestRun, 0, 30)) && /^\d{1,2}:\d\d$/.test(d.easyPace), why: d.easyPace && !/^\d{1,2}:\d\d$/.test(d.easyPace) ? "Write pace like 9:30." : undefined, body: (
      <div className="space-y-5">
        <Label t="Lifting"><div className="space-y-1.5">{EXPERIENCE.map(([v, t, s]) => <Choice key={v} on={d.experience === v} title={t} sub={s} onClick={() => put({ experience: v })} />)}</div></Label>
        <Label t="Running"><div className="grid grid-cols-2 gap-2"><Num label="Longest run lately, miles" value={d.longestRun} set={(longestRun) => put({ longestRun })} ph="0 if none" /><Num text label="Easy pace per mile" value={d.easyPace} set={(easyPace) => put({ easyPace })} /></div></Label>
      </div>
    ) },
    { title: "Your week", ok: d.days.length > 0 && lifts + runs > 0, body: (
      <div className="space-y-5">
        <Label t="Days you can train"><div className="grid grid-cols-7 gap-1">{DOW.map((t, i) => { const on = d.days.includes(i); return <button key={t} type="button" aria-pressed={on} aria-label={dayLong(addDays("2026-12-28", i))} onClick={() => put({ days: on ? d.days.filter((x) => x !== i) : [...d.days, i].sort() })} className={`min-h-12 rounded-lg text-[15px] font-medium ${on ? "bg-ink text-ground" : "bg-panel text-dim"}`}>{t}</button>; })}</div></Label>
        <Label t="Lifts a week"><Seg label="Lifts a week" value={String(lifts)} options={["0", "1", "2", "3", "4", "5"].map((x) => [x, x])} onChange={(x) => put({ lifts: Number(x) })} /></Label>
        <Label t="Runs a week"><Seg label="Runs a week" value={String(runs)} options={["0", "1", "2", "3", "4", "5"].map((x) => [x, x])} onChange={(x) => put({ runs: Number(x) })} /></Label>
        {runs >= 2 && <Label t="Long run day"><select className="field bg-panel" aria-label="Long run day" value={d.longDay} onChange={(e) => put({ longDay: Number(e.target.value) })}>{d.days.map((i) => <option key={i} value={i}>{dayLong(addDays("2026-12-28", i))}</option>)}</select></Label>}
        <Label t="Usual time" hint="On two-a-days, the run goes first and the lift goes later."><Seg label="Usual time" value={d.time} options={[["AM", "Morning"], ["PM", "Afternoon / evening"]]} onChange={(time) => put({ time })} /></Label>
        <Label t="Two-a-days"><Seg label="Two-a-days" value={d.doubles ? "y" : "n"} options={[["y", "Fine"], ["n", "One session a day"]]} onChange={(v) => put({ doubles: v === "y" })} /></Label>
        <Label t="Time per lift"><Seg label="Time per lift" value={String(d.minutes)} options={[["30", "30 min"], ["45", "45"], ["60", "60"], ["75", "75"]]} onChange={(v) => put({ minutes: Number(v) })} /></Label>
        <Label t="Mobility day" hint="Added on an open day when there's room."><Seg label="Mobility day" value={d.mobility ? "y" : "n"} options={[["y", "Yes"], ["n", "No"]]} onChange={(v) => put({ mobility: v === "y" })} /></Label>
      </div>
    ) },
    { title: "Gear and body", ok: !!d.equipment, body: (
      <div className="space-y-5">
        <Label t="What you train with"><div className="space-y-1.5">{EQUIP.map(([v, t, s]) => <Choice key={v} on={d.equipment === v} title={t} sub={s} onClick={() => put({ equipment: v })} />)}</div></Label>
        <Label t="Anything to work around?" hint="Lifts that load these areas hard are left out. Optional.">
          <div className="grid grid-cols-2 gap-1.5">{LIMITS.map(([v, t]) => { const on = d.limits.includes(v); return <Choice key={v} on={on} title={t} onClick={() => put({ limits: on ? d.limits.filter((x) => x !== v) : [...d.limits, v] })} />; })}</div>
        </Label>
        <p className="text-[14px] text-dim">Have a heart condition, chest pain, dizziness, recent surgery, or pain that's getting worse? Get cleared by a doctor before starting.</p>
      </div>
    ) },
  ];

  const i = Math.min(d.step, steps.length);
  const review = i === steps.length;
  const profile = (): Profile => ({
    goal: d.goal!, ...(d.goal === "event" ? { event: d.event, eventDate: d.eventDate } : {}), sex: d.sex!, age: Math.round(n(d.age)), heightIn: heightOf(d), weightLb: n(d.weight), ...(bf !== undefined ? { bodyFat: bf } : {}),
    experience: d.experience!, longestRun: n(d.longestRun) || 0, easyPace: d.easyPace, days: d.days, longDay: d.days.includes(d.longDay) ? d.longDay : d.days[d.days.length - 1], lifts, runs, time: d.time, doubles: d.doubles, minutes: d.minutes, mobility: d.mobility, equipment: d.equipment!, limits: d.limits,
  });
  const ready = steps.every((s) => s.ok);
  const preview = review && ready ? buildProgram(profile(), start) : null;
  const go = (step: number) => { put({ step }); window.scrollTo(0, 0); };
  const cur = steps[i];
  const hadLogs = Object.keys(app.weeks).some((w) => w >= start && app.weeks[w].sessions);

  return (
    <main className="mx-auto max-w-xl" style={{ paddingLeft: "max(16px, env(safe-area-inset-left, 0px))", paddingRight: "max(16px, env(safe-area-inset-right, 0px))", paddingTop: 12, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}>
      <div className="flex items-center gap-3 pb-4">
        <div className="flex flex-1 gap-1" role="progressbar" aria-label="Setup progress" aria-valuenow={i} aria-valuemin={0} aria-valuemax={steps.length}>{[...steps, 0].map((_, k) => <span key={k} className="h-1 flex-1 rounded-full" style={{ background: k <= i ? "var(--color-ink)" : "var(--color-raised)" }} />)}</div>
        <button className="min-h-11 text-[15px] text-dim underline underline-offset-4" onClick={() => { clearDraft(); if (!app.core.setupDone) store.set(P.patchCore(app, { setupDone: true })); onDone(); }}>{app.core.program ? "Cancel" : "Skip setup"}</button>
      </div>
      <h1 className="mb-5 text-[36px]">{review ? "Your plan" : cur.title}</h1>
      {!review ? cur.body : preview ? (
        <div className="space-y-5">
          <div><p className="text-[17px]">{preview.event ? `${EVENTS[preview.event].name}, ${monthDay(preview.eventDate!)}` : GOALS[preview.goal].name}</p><p className="text-dim">{preview.runs.length} weeks, {preview.layout.filter((x) => x.kind === "lift").length} lifts and {preview.layout.filter((x) => x.kind === "run").length} runs a week</p></div>
          {preview.notes.map((x) => <p key={x} className="flex gap-2 rounded-lg bg-run/20 px-3 py-2.5 text-[15px] text-warn"><span className="mt-0.5"><Icon n="warn" size={16} /></span><span>{x}</span></p>)}
          <Timeline g={preview} />
          <ol className="space-y-1.5">{preview.blocks.map((b, k) => <li key={k} className="rounded-xl bg-panel px-4 py-3"><b className="font-display text-xl font-semibold">{blockName(preview, k)}</b> <span className="text-dim">{b.weeks} week{b.weeks > 1 ? "s" : ""}</span><p className="text-[15px] text-dim">{KINDS[b.kind].why}</p></li>)}</ol>
          <Label t="Start"><Seg label="Start" value={d.start} options={[["this", "This week"], ["next", `Mon, ${monthDay(addDays(weekOf(today), 7))}`]]} onChange={(v) => put({ start: v })} /></Label>
          <p className="text-[14px] text-dim">{hadLogs ? "Replaces workouts you haven't logged from that week on. " : ""}Anything logged, your foods and your supplements stay.</p>
        </div>
      ) : <p className="text-dim">Something's missing. Go back and check your answers.</p>}
      {i === 0 && <Brand />}
      {!review && cur.why && <p role="alert" className="mt-4 text-[15px] text-warn">{cur.why}</p>}
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-ground" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="mx-auto flex max-w-xl gap-2 px-4 py-2.5">
          {i > 0 && <button className="btn min-h-12" onClick={() => go(i - 1)}>Back</button>}
          {!review ? <button className="btn-main flex-1" disabled={!cur.ok} onClick={() => go(i + 1)}>Next</button>
            : <button className="btn-main flex-1" disabled={!preview} onClick={() => { store.set(P.startProgram(store.get().app, profile(), start, today), "Plan started"); clearDraft(); onDone(); }}>Start this plan</button>}
        </div>
      </div>
    </main>
  );
}

/** One bar per week, height = how hard, grouped by block. */
export function Timeline({ g, now = -1 }: { g: Program; now?: number }) {
  let w = 0;
  return (
    <div className="flex items-end gap-1.5" role="img" aria-label={`Blocks: ${g.blocks.map((b) => `${blockName(g, g.blocks.indexOf(b))} ${b.weeks} weeks`).join(", ")}${now >= 0 ? `. You are in week ${now + 1}` : ""}`}>
      {g.blocks.map((b, bi) => (
        <div key={bi} style={{ flex: b.weeks }}>
          <div className="flex h-20 items-end gap-0.5">
            {Array.from({ length: b.weeks }, (_, k) => {
              const idx = w++;
              const easy = (b.deload && k === b.weeks - 1) || b.kind === "taper";
              const h = easy ? 30 - (b.kind === "taper" ? k * 5 : 0) : 55 + (45 * (k + 1)) / Math.max(1, b.weeks - (b.deload ? 1 : 0));
              return <span key={k} className="flex-1 rounded-t-sm" style={{ height: `${h}%`, background: idx === now ? "var(--color-ink)" : easy ? "var(--color-raised)" : idx < now ? "color-mix(in srgb, var(--color-lift) 45%, var(--color-ground))" : "var(--color-lift)" }} />;
            })}
          </div>
          <span className="mt-1 block overflow-hidden text-[13px] text-ellipsis whitespace-nowrap text-dim">{b.weeks < 2 && g.blocks.length > 3 ? "" : blockName(g, bi).replace("Endurance ", "").replace(/^./, (c) => c.toUpperCase())}</span>
        </div>
      ))}
    </div>
  );
}
