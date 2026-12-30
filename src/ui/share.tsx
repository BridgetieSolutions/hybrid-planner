import { useState } from "react";
import { addDays, dayLong, dayShort, monthDay, todayKey } from "../domain/dates";
import { findExercise } from "../domain/exercises";
import { isRun } from "../domain/engine";
import { readShare, shareLink, type SharedWorkout } from "../domain/share";
import type { Limit, Session } from "../domain/types";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { AppIcon, Icon, Sheet, sessionColor } from "./kit";
import { nameOf } from "./names";
import { range } from "./workout";

const LIMIT: Record<Limit, string> = { back: "low back", hip: "hips", knee: "knees", shoulder: "shoulders" };

export async function shareWorkout(s: Session) {
  const { app } = store.get();
  const url = shareLink(s, app.core.exercises);
  const text = `Train with me: ${nameOf(s)}, ${dayLong(s.date)} ${monthDay(s.date)}. To add it: touch and hold this link, tap Copy, then open Hybrid Planner and tap Accept a shared workout.`;
  if (navigator.share) { try { await navigator.share({ title: `${nameOf(s)}, ${dayShort(s.date)}`, text, url }); } catch { /* closed without sharing */ } return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); store.say("Workout link copied"); } catch { store.say("Couldn't share from this browser"); }
}

/** What's in the shared workout. */
function Preview({ w }: { w: SharedWorkout }) {
  const line = [w.miles && `${w.miles} mi`, w.pace].filter(Boolean).join("  ·  ");
  return (
    <div className="rounded-xl bg-raised p-4">
      <p className="text-[15px] font-semibold" style={{ color: sessionColor(w.type) }}>{dayLong(w.date)}, {monthDay(w.date)}, {w.time === "AM" ? "morning" : "afternoon"}</p>
      <h3 className="text-[28px]">{w.title}</h3>
      {line && <p className="mt-1 font-display text-xl font-medium">{line}</p>}
      {w.notes && <p className="mt-1 text-[15px] text-dim">{w.notes}</p>}
      {w.items.length > 0 && <ul className="mt-2 space-y-1 text-[15px]">{w.items.filter((i) => i.block !== "prep").map((i, k) => { const e = findExercise(i.ex, w.custom); return <li key={k} className="flex gap-3"><span className="flex-1">{e.name}</span><span className="shrink-0 text-dim">{i.sets} x {range(i)}{e.unit === "reps" ? "" : ` ${e.unit}`}</span></li>; })}</ul>}
    </div>
  );
}

export function AcceptSheet({ w, onClose, onAccepted }: { w: SharedWorkout; onClose: () => void; onAccepted: (date: string) => void }) {
  const { app } = useStore();
  const today = todayKey();
  const days = Array.from({ length: 8 }, (_, i) => addDays(today, i));
  if (w.date > days[7]) days.push(w.date);
  const [date, setDate] = useState(w.date >= today ? w.date : today);
  const there = P.sessionsOn(app, date), open = P.replaceable(app, date);
  const [choice, setChoice] = useState<string | null | undefined>(undefined);
  const pick = choice === undefined || (choice !== null && !open.some((x) => x.id === choice)) || (choice === null && there.length >= 2) ? P.suggestReplace(app, date, w.type) : choice;
  const blocked = there.length >= 2 && !open.length;
  const limits = [...new Set(w.items.flatMap((i) => findExercise(i.ex, w.custom).stress).filter((l) => app.core.profile?.limits.includes(l)))];
  const old = there.find((x) => x.id === pick);
  const full = P.refillShared(app, w);
  const putBack = () => { store.set(P.updateSession(store.get().app, full!), `${w.title} is whole again. Your logged sets stayed`); onAccepted(full!.date); };
  const accept = () => {
    const next = P.acceptShared(app, w, date, pick ?? null);
    if (next === app) return;
    store.set(next, old ? `${w.title} replaced ${nameOf(old)} on ${dayShort(date)}` : `${w.title} added to ${dayShort(date)}`);
    onAccepted(date);
  };
  return (
    <Sheet title="Shared workout" onClose={onClose}>
      {full && <section className="mb-4 rounded-xl border-2 border-ink/70 p-3.5"><h3 className="text-xl">You already have this on {dayShort(full.date)}, {monthDay(full.date)}</h3>
        <p className="mt-1 text-[15px] text-dim">Some of it is missing there. This puts the full workout back and keeps every set you logged.</p>
        <button className="btn-main mt-3 w-full" onClick={putBack}>Put the full workout back</button></section>}
      {full && <h3 className="mb-2 text-xl">Or do it again on another day</h3>}
      <Preview w={w} />
      {!full && w.date < today && <p className="mt-2 text-[14px] text-dim">This was shared for a day that's passed, so pick a new one.</p>}
      <label className="mt-4 block text-[14px] text-dim">Do it on<select className="field mt-1 text-ink" value={date} onChange={(e) => { setDate(e.target.value); setChoice(undefined); }}>{days.map((d) => <option key={d} value={d}>{d === today ? "Today" : d === days[1] ? "Tomorrow" : dayLong(d)}, {monthDay(d)}</option>)}</select></label>
      {there.length > 0 && (
        <fieldset className="m-0 mt-4 border-0 p-0"><legend className="mb-1.5 text-[14px] text-dim">What about your own workout?</legend>
          <div className="space-y-1.5">
            {there.map((x) => { const done = !open.includes(x), on = pick === x.id; return (
              <button key={x.id} type="button" role="radio" aria-checked={on} disabled={done} onClick={() => setChoice(x.id)} className={`flex min-h-13 w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left ${on ? "bg-ink text-ground" : "bg-raised"}`}><span className="flex-1">Replace <b className="font-semibold">{nameOf(x)}</b>{done && " (already logged)"}</span>{on && <Icon n="check" size={18} />}</button>); })}
            {there.length < 2 && <button type="button" role="radio" aria-checked={pick === null} onClick={() => setChoice(null)} className={`flex min-h-13 w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left ${pick === null ? "bg-ink text-ground" : "bg-raised"}`}><span className="flex-1">Keep mine and add this too</span>{pick === null && <Icon n="check" size={18} />}</button>}
          </div>
        </fieldset>
      )}
      {limits.length > 0 && <p className="mt-3 flex gap-2 rounded-lg bg-run/20 px-3 py-2 text-[15px] text-warn"><span className="mt-0.5"><Icon n="warn" size={16} /></span><span>Some of these lifts load your {limits.map((l) => LIMIT[l]).join(" and ")}, which you asked to work around. You can swap them after accepting.</span></p>}
      {w.type === "lower" && blocked === false && <Clash app={app} w={w} date={date} pick={pick ?? null} />}
      <p className="mt-3 text-[14px] text-dim">Your meals adjust to match. Suggested weights come from your own history{isRun(w) ? "" : ", not theirs"}. The rest of your plan stays the same.</p>
      <button className="btn-main mt-3 w-full" disabled={blocked} onClick={accept}>{blocked ? "That day is already logged" : old ? "Accept and replace" : "Accept workout"}</button>
      <button className="btn mt-2 w-full bg-transparent text-dim" onClick={onClose}>No thanks</button>
    </Sheet>
  );
}
function Clash({ app, w, date, pick }: { app: Parameters<typeof P.acceptShared>[0]; w: SharedWorkout; date: string; pick: string | null }) {
  const next = P.sessionsOn(P.acceptShared(app, w, date, pick), addDays(date, 1)).find((x) => x.type === "long" || x.type === "speed");
  return next ? <p className="mt-3 flex gap-2 rounded-lg bg-run/20 px-3 py-2 text-[15px] text-warn"><span className="mt-0.5"><Icon n="warn" size={16} /></span><span>You have {nameOf(next)} the next day. Heavy legs may slow you down.</span></p> : null;
}

/** One tap from the Today screen: if a workout link is already copied, go straight to it. */
export async function workoutFromClipboard(): Promise<SharedWorkout | null> {
  try { return readShare(await navigator.clipboard.readText()); } catch { return null; }
}

/** In the installed app: bring in a workout someone sent. */
export function PasteSheet({ onClose, onFound }: { onClose: () => void; onFound: (w: SharedWorkout) => void }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const read = (t: string) => { const w = readShare(t); if (w) onFound(w); else setMsg(t.trim() ? /train with me/i.test(t) ? "That copied the words but not the link. Touch and hold the link itself, then tap Copy." : "No workout in that. Touch and hold the workout link, tap Copy, then try again." : "Nothing copied yet. Copy the workout link first."); };
  const paste = async () => { try { read(await navigator.clipboard.readText()); } catch { setMsg("Couldn't read the clipboard. Paste the link in the box instead."); } };
  return (
    <Sheet title="Accept a shared workout" onClose={onClose}>
      <ol className="m-0 mb-4 list-decimal space-y-1 pl-5 text-[16px]"><li>In your messages, touch and hold the workout link.</li><li>Tap <b className="font-semibold">Copy</b>.</li><li>Come back here and tap the button below.</li></ol>
      <button className="btn-main w-full" onClick={paste}>Paste workout</button>
      <p role="status" className="mt-2 min-h-5 text-[15px] text-warn">{msg}</p>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); read(text); }}><input className="field" aria-label="Workout link" placeholder="Or paste the link here" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn" disabled={!text.trim()}>Open</button></form>
    </Sheet>
  );
}

/** What a phone browser shows when someone taps a workout link. */
export function SharedLanding({ w, link, onInstall, onHere }: { w: SharedWorkout; link: string; onInstall: () => void; onHere: () => void }) {
  const [state, setState] = useState<"" | "copied" | "failed">("");
  const copy = async () => { try { await navigator.clipboard.writeText(link); setState("copied"); } catch { setState("failed"); } };
  return (
    <main className="mx-auto max-w-md" style={{ paddingLeft: "max(16px, env(safe-area-inset-left, 0px))", paddingRight: "max(16px, env(safe-area-inset-right, 0px))", paddingTop: 24, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 32px)" }}>
      <div className="mb-5 flex items-center gap-3"><AppIcon size={56} /><div><h1 className="text-[30px]">Train together?</h1><p className="text-[15px] text-dim">Hybrid Planner by Bridgetie</p></div></div>
      <Preview w={w} />
      {state === "copied" ? (
        <div role="status" className="mt-4 rounded-xl bg-ink p-4 text-ground"><b className="font-display text-[24px] font-semibold">Copied</b><p className="mt-1">Now open <b>Hybrid Planner</b> from your Home Screen and tap <b>Accept a shared workout</b> on the Today screen.</p></div>
      ) : <button className="btn-main mt-4 w-full" onClick={copy}>Copy for the app</button>}
      {state === "failed" && <p role="status" className="mt-2 text-[15px] text-warn">Couldn't copy. Copy the link from your message instead.</p>}
      <div className="mt-5 flex flex-col items-start gap-1 text-[15px]">
        <button className="min-h-11 text-left underline underline-offset-4" onClick={onInstall}>I don't have the app yet</button>
        <button className="min-h-11 text-left text-dim underline underline-offset-4" onClick={onHere}>I use it in this browser</button>
      </div>
    </main>
  );
}
