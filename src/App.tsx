import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, dayLong, dayShort, monthDay, todayKey, weekDays, weekOf } from "./domain/dates";
import { MACROS, MACRO_NAMES, SESSION_NAMES } from "./domain/defaults";
import { conflictsFor, dayType, isRun } from "./domain/engine";
import type { Food, Macro, Session } from "./domain/types";
import * as P from "./state/planner";
import { store, useStore } from "./state/store";
import { claudeDownload, inClaude } from "./storage/claudeArtifact";
import { CarbCurve, FactsSheet, FillBar, PortionPanel, WindowCard, fillCount } from "./ui/fuel";
import { Brand, Check, Dot, Icon, Seg, Sheet, Star, macroColor, sessionColor } from "./ui/kit";
import { AddSheet, EditSheet, Flag, MoveSheet, SessionCard, nameOf, targetLine } from "./ui/sessions";
import { SuppCard } from "./ui/supps";
import { PlanTab, programWeekLabel } from "./ui/plan";
import { Setup } from "./ui/setup";
import { FirstWeek, Tour } from "./ui/tour";
import { InstallGuide, inPhoneBrowser, needsInstall } from "./ui/install";
import { AcceptSheet, PasteSheet, SharedLanding, workoutFromClipboard } from "./ui/share";
import { readShare, type SharedWorkout } from "./domain/share";
import { WorkoutSheet } from "./ui/workout";
import { proteinRange } from "./domain/body";

type Tab = "today" | "week" | "plan" | "food" | "cart";
type Modal = { kind: "move" | "edit" | "lift"; s: Session } | { kind: "add"; date: string } | { kind: "data" } | { kind: "paste" } | null;
const TABS: [Tab, string][] = [["today", "Today"], ["week", "Week"], ["plan", "Plan"], ["food", "Foods"], ["cart", "Grocery"]];

/** Rolls over when the app is reopened on a new day. */
function useToday() {
  const [t, setT] = useState(todayKey);
  useEffect(() => {
    const f = () => setT(todayKey());
    document.addEventListener("visibilitychange", f);
    const i = setInterval(f, 60_000);
    return () => { document.removeEventListener("visibilitychange", f); clearInterval(i); };
  }, []);
  return t;
}

export default function App() {
  const today = useToday();
  const [tab, setTab] = useState<Tab>("today");
  const [date, setDate] = useState(today);
  const [week, setWeek] = useState(weekOf(today));
  const [modal, setModal] = useState<Modal>(null);
  const { app } = useStore();
  const [setup, setSetup] = useState(false);
  const [install, setInstall] = useState(needsInstall);
  const [incoming, setIncoming] = useState<SharedWorkout | null>(() => readShare(location.hash));
  const [landing, setLanding] = useState(() => !!incoming && inPhoneBrowser());
  const link = useRef(location.href);
  useEffect(() => {
    const f = () => { const w = readShare(location.hash); if (w) { link.current = location.href; setIncoming(w); setLanding(inPhoneBrowser()); } };
    addEventListener("hashchange", f); return () => removeEventListener("hashchange", f);
  }, []);
  const doneIncoming = () => { setIncoming(null); if (location.hash) history.replaceState(null, "", location.pathname + location.search); };
  const prev = useRef(today);
  useEffect(() => {
    if (prev.current === today) return;
    if (date === prev.current) { setDate(today); setWeek(weekOf(today)); }
    prev.current = today;
  }, [today, date]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  const close = () => setModal(null);
  const goDay = (d: string) => { setDate(d); setTab("today"); };
  const touring = !app.core.tourDone;
  const endTour = useCallback(() => { store.set(P.patchCore(store.get().app, { tourDone: true })); setTab("today"); window.scrollTo(0, 0); }, []);
  if (landing && incoming) return <SharedLanding w={incoming} link={link.current} onInstall={() => { setLanding(false); setInstall(true); doneIncoming(); }} onHere={() => { setLanding(false); setInstall(false); }} />;
  if (install) return <InstallGuide onContinue={() => setInstall(false)} />;
  if (setup || !app.core.setupDone) return <><Setup onDone={() => { setSetup(false); setTab("plan"); window.scrollTo(0, 0); }} /><ToastBar /></>;
  return (
    <>
      <main className="mx-auto max-w-5xl" style={{ paddingLeft: "max(16px, env(safe-area-inset-left, 0px))", paddingRight: "max(16px, env(safe-area-inset-right, 0px))", paddingTop: 12, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" }}>
        {tab === "today" && <Today date={date} today={today} setDate={setDate} open={setModal} setTab={setTab} take={setIncoming} />}
        {tab === "week" && <Week week={week} setWeek={setWeek} today={today} open={setModal} goDay={goDay} />}
        {tab === "plan" && <PlanTab today={today} setup={() => { setSetup(true); window.scrollTo(0, 0); }} openLift={(s) => setModal({ kind: "lift", s })} />}
        {tab === "food" && <FoodBank open={setModal} />}
        {tab === "cart" && <Grocery week={week} setWeek={setWeek} today={today} />}
      </main>
      <nav aria-label="Screens" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-ground" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="mx-auto flex max-w-xl">
          {TABS.map(([id, label]) => (
            <button key={id} aria-current={tab === id ? "page" : undefined} onClick={() => { if (id === "today") setDate(today); setTab(id); }}
              className={`flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${tab === id ? "text-ink" : "text-dim"}`}>
              <Icon n={id} size={24} />{label}
            </button>
          ))}
        </div>
      </nav>
      <ToastBar />
      {incoming && <AcceptSheet w={incoming} onClose={doneIncoming} onAccepted={(d) => { doneIncoming(); setDate(d); setTab("today"); window.scrollTo(0, 0); }} />}
      {modal?.kind === "paste" && <PasteSheet onClose={close} onFound={(w) => { close(); setIncoming(w); }} />}
      {touring && !modal && !incoming && <Tour setTab={(t) => { if (t === "today") setDate(today); if (t === "week") setWeek(weekOf(today)); setTab(t); }} onDone={endTour} />}
      {modal?.kind === "move" && <MoveSheet s={modal.s} onClose={close} />}
      {modal?.kind === "lift" && <WorkoutSheet id={modal.s.id} date={modal.s.date} onClose={close} />}
      {modal?.kind === "edit" && <EditSheet s={modal.s} onClose={close} />}
      {modal?.kind === "add" && <AddSheet date={modal.date} onClose={close} />}
      {modal?.kind === "data" && <DataSheet onClose={close} />}
    </>
  );
}

function ToastBar() {
  const { toast } = useStore();
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(store.dismiss, toast.undo ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast?.id]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-4" style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 72px)" }}>
      {toast && (
        <div className="pointer-events-auto flex min-h-12 max-w-xl items-center gap-2 rounded-xl bg-ink py-1 pr-1.5 pl-4 text-[15px] font-medium text-ground">
          <span className="flex-1">{toast.text}</span>
          {toast.undo ? <button className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-4" onClick={store.undo}>Undo</button> : <button className="flex size-11 items-center justify-center" aria-label="Dismiss" onClick={store.dismiss}><Icon n="x" size={18} /></button>}
        </div>
      )}
    </div>
  );
}

type Open = (m: Modal) => void;
const NOUN = { rest: "Rest / easy day", run: "Run day", lift: "Lift day", double: "Double day" };

function Today({ date, today, setDate, open, setTab, take }: { take: (w: SharedWorkout) => void; setTab: (t: Tab) => void; date: string; today: string; setDate: (d: string) => void; open: Open }) {
  const { app } = useStore();
  const sessions = P.sessionsOn(app, date);
  const next = P.sessionsOn(app, addDays(date, 1));
  const plan = P.planFor(app, date);
  const { filled, total } = fillCount(app, [date]);
  return (
    <>
      <header className="flex items-end gap-2 pb-3">
        <div className="flex-1"><h1 className="text-[38px]">{date === today ? "Today" : dayLong(date)}</h1><p className="text-[15px] text-dim">{date === today && `${dayLong(date)}, `}{monthDay(date)} · {programWeekLabel(app, weekOf(date)) || NOUN[dayType(sessions)]}</p></div>
        {date !== today && <button className="btn" onClick={() => setDate(today)}>Today</button>}
      </header>
      <DayStrip date={date} today={today} setDate={setDate} />
      {date === today && <FirstWeek setTab={setTab} />}
      <div className="mt-4 grid gap-6 md:grid-cols-[5fr_7fr] md:items-start">
        <div className="space-y-2">
          {sessions.map((s, i) => <div key={s.id} data-tour={i === 0 ? "session" : undefined}><SessionCard s={s} onEdit={() => open({ kind: "edit", s })} onMove={() => open({ kind: "move", s })} /></div>)}
          {!sessions.length && <p data-tour="session" className="rounded-xl bg-panel p-4 text-dim">No sessions.</p>}
          {sessions.length < 2 && <button className="btn w-full bg-transparent text-dim" onClick={() => open({ kind: "add", date })}><Icon n="plus" size={18} />Add session</button>}
          <button className="btn w-full bg-transparent text-dim" onClick={async () => { const w = await workoutFromClipboard(); if (w) take(w); else open({ kind: "paste" }); }}><Icon n="share" size={18} />Accept a shared workout</button>
          <button onClick={() => setDate(addDays(date, 1))} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line px-4 py-2 text-left">
            <span className="flex-1"><span className="block text-[14px] text-dim">{date === today ? "Tomorrow" : `Next day, ${dayShort(addDays(date, 1))}`}</span>
              <span className="font-display text-xl font-medium">{next.length ? next.map((s, i) => <span key={s.id}>{i > 0 && " + "}<span style={{ color: sessionColor(s.type) }}>{nameOf(s)}</span></span>) : "Rest"}</span></span>
            <span className="text-dim"><Icon n="right" /></span>
          </button>
        </div>
        <div className="space-y-6">
          <section>
            <div data-tour="fuel">
            <div className="mb-3 flex items-baseline"><h2 className="flex-1 text-[26px]">Fuel</h2><span className="text-[15px] text-dim">{filled} of {total} picked</span></div>
            <CarbCurve plan={plan} />
            </div>
            {app.core.profile && !app.core.trackAmounts && <p className="mt-1 text-[15px]">Protein today: {proteinRange(app.core.profile).join("–")} g</p>}
            <PortionPanel date={date} />
            <div data-tour="fill" className="my-3"><FillBar dates={[date]} noun="day" saveFrom={date} /></div>
            <div className="space-y-2">{plan.windows.map((w, i) => <div key={w.id + date} data-tour={i === 0 ? "meal" : undefined}><WindowCard w={w} date={date} /></div>)}</div>
          </section>
          <SuppCard date={date} />
        </div>
      </div>
    </>
  );
}

function DayStrip({ date, today, setDate }: { date: string; today: string; setDate: (d: string) => void }) {
  const { app } = useStore();
  const wk = weekOf(date);
  return (
    <div className="flex items-stretch gap-1">
      <button className="flex w-7 items-center justify-center text-dim" aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}><Icon n="left" size={18} /></button>
      {weekDays(wk).map((d) => {
        const on = d === date;
        return (
          <button key={d} onClick={() => setDate(d)} aria-pressed={on} aria-label={`${dayLong(d)}, ${monthDay(d)}: ${P.sessionsOn(app, d).map((s) => SESSION_NAMES[s.type]).join(" and ") || "rest"}`}
            className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-lg ${on ? "bg-ink text-ground" : "bg-panel"}`}>
            <span className={`text-[13px] ${on ? "" : d === today ? "font-bold text-ink" : "text-dim"}`}>{dayShort(d).slice(0, 2)}</span>
            <span className="font-display text-xl leading-none font-semibold">{Number(d.slice(8))}</span>
            <span className="flex h-1.5 gap-1">{P.sessionsOn(app, d).map((s) => <i key={s.id} className="h-1.5 w-3 rounded-full" style={{ background: on && s.type === "mobility" ? "#6b7676" : sessionColor(s.type) }} />)}</span>
          </button>
        );
      })}
      <button className="flex w-7 items-center justify-center text-dim" aria-label="Next week" onClick={() => setDate(addDays(date, 7))}><Icon n="right" size={18} /></button>
    </div>
  );
}

function WeekNav({ week, setWeek, today, title, sub }: { week: string; setWeek: (w: string) => void; today: string; title: string; sub?: string }) {
  const rel = week === weekOf(today) ? "This week" : week === addDays(weekOf(today), 7) ? "Next week" : week === addDays(weekOf(today), -7) ? "Last week" : "";
  return (
    <header className="flex items-end pb-3">
      <div className="flex-1"><h1 className="text-[38px]">{title}</h1><p className="text-[15px] text-dim">{rel && `${rel}, `}{monthDay(week)} – {monthDay(addDays(week, 6))}{sub && ` · ${sub}`}</p></div>
      <button className="icon-btn" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))}><Icon n="left" /></button>
      <button className="icon-btn" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))}><Icon n="right" /></button>
    </header>
  );
}

function Week({ week, setWeek, today, open, goDay }: { week: string; setWeek: (w: string) => void; today: string; open: Open; goDay: (d: string) => void }) {
  const { app } = useStore();
  const days = weekDays(week);
  const all = P.weekSessions(app, week);
  const firstBusy = days.find((d) => all.some((s) => s.date === d));
  const count = (f: (s: Session) => boolean) => new Set(all.filter(f).map((s) => s.date)).size;
  const miles = all.reduce((n, s) => n + (isRun(s) ? s.miles ?? 0 : 0), 0);
  const logged = all.reduce((n, s) => n + (s.log?.miles ?? 0), 0);
  const { filled, total } = fillCount(app, days);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return (
    <>
      <WeekNav week={week} setWeek={setWeek} today={today} title="Week" sub={programWeekLabel(app, week)} />
      <dl className="mb-4 grid grid-cols-4 gap-2">
        {[[count(isRun), "run days"], [count((s) => !isRun(s) && s.type !== "mobility"), "lift days"], [r1(miles), "target mi"], [r1(logged), "logged mi"]].map(([v, l]) => (
          <div key={l} className="flex flex-col-reverse"><dt className="text-[14px] text-dim">{l}</dt><dd className="m-0 font-display text-[34px] leading-none font-semibold">{v}</dd></div>
        ))}
      </dl>
      <ul className="space-y-1.5 md:grid md:grid-cols-2 md:gap-2 md:space-y-0">
        {days.map((d) => {
          const ss = P.sessionsOn(app, d);
          const flags = conflictsFor(ss, P.sessionsOn(app, addDays(d, 1)));
          const f = fillCount(app, [d]);
          return (
            <li key={d} data-tour={d === firstBusy ? "week-row" : undefined} className="rounded-xl bg-panel p-1.5">
              <div className="flex items-start gap-1.5">
                <button className="flex min-h-14 w-15 shrink-0 flex-col items-center justify-center rounded-lg" aria-label={`Open ${dayLong(d)}`} onClick={() => goDay(d)}>
                  <b className={`font-display text-xl leading-tight font-semibold ${d === today ? "underline decoration-2 underline-offset-4" : ""}`}>{dayShort(d)}</b>
                  <span className="text-[13px] text-dim">{f.filled}/{f.total} fuel</span>
                </button>
                <div className="flex-1 space-y-1">
                  {ss.map((s) => (
                    <div key={s.id} className="flex items-center rounded-lg bg-raised">
                      <button className="flex min-h-14 flex-1 items-center gap-2.5 py-1.5 pl-2.5 text-left" onClick={() => open({ kind: s.items ? "lift" : "edit", s })}>
                        <span className="w-7 shrink-0 text-[14px] text-dim">{s.time}</span>
                        <span className="flex-1"><span className={`block leading-tight font-medium ${s.log?.done ? "line-through" : ""}`} style={{ color: sessionColor(s.type) }}>{nameOf(s)}</span>
                          {targetLine(s) && <span className="text-[14px] text-dim">{targetLine(s)}</span>}</span>
                      </button>
                      <button className="icon-btn text-ink" aria-label={`Move ${nameOf(s)}`} onClick={() => open({ kind: "move", s })}><Icon n="move" size={20} /></button>
                    </div>
                  ))}
                  {ss.length < 2 && <button className="flex min-h-11 w-full items-center gap-1.5 px-2.5 text-[14px] text-dim" onClick={() => open({ kind: "add", date: d })}><Icon n="plus" size={16} />{ss.length ? "Add second session" : "Add session"}</button>}
                </div>
              </div>
              {flags.map((x) => <Flag key={x} text={x} className="mt-1.5" />)}
            </li>
          );
        })}
      </ul>
      <section className="mt-6">
        <div className="mb-2 flex items-baseline"><h2 className="flex-1 text-[26px]">Fill the week's food</h2><span className="text-[15px] text-dim">{filled} of {total}</span></div>
        <FillBar dates={days} noun="week" />
      </section>
      {app.core.program && week >= app.core.program.start
        ? <button className="btn mt-4 w-full" onClick={() => store.set(P.keepDays(app, week), "Saved. Later weeks use these days")}>Use these days for the rest of the plan</button>
        : <button className="btn mt-4 w-full" onClick={() => store.set(P.saveWeekAsTemplate(app, week), "Saved. Weeks you haven't edited now follow this one")}>Make this my default week</button>}
    </>
  );
}

function FoodBank({ open }: { open: Open }) {
  const { app } = useStore();
  const [macro, setMacro] = useState<Macro>("quick");
  const [facts, setFacts] = useState<Food | null>(null);
  const [name, setName] = useState("");
  const foods = app.core.foods.filter((f) => f.macro === macro && !f.archived);
  return (
    <div className="mx-auto max-w-2xl">
      <header className="flex items-center pb-3"><h1 className="flex-1 text-[38px]">Foods</h1><button className="btn" onClick={() => open({ kind: "data" })}><Icon n="data" size={18} />Settings</button></header>
      <div data-tour="foods" className="grid grid-cols-3 gap-1.5" role="group" aria-label="Category">
        {MACROS.map((m) => (
          <button key={m} aria-pressed={m === macro} onClick={() => setMacro(m)} className={`flex min-h-12 items-center gap-1.5 rounded-lg px-2.5 text-left text-[14px] leading-tight font-medium ${m === macro ? "bg-ink text-ground" : "bg-panel"}`}><Dot c={macroColor(m)} />{MACRO_NAMES[m]}</button>
        ))}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; store.set(P.addFood(app, name.trim(), macro), `${name.trim()} added`); setName(""); }}>
        <input className="field" aria-label={`Add to ${MACRO_NAMES[macro]}`} placeholder={`Add a ${MACRO_NAMES[macro].toLowerCase()}`.replace("a electro", "an electro").replace("electrolytes", "electrolyte source")} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()}>Add</button>
      </form>
      <ul className="mt-3 divide-y divide-line rounded-xl bg-panel">
        {foods.map((f) => (
          <li key={f.id} className="flex items-center pl-4">
            <span className="flex-1 py-2 text-[17px]">{f.name}</span>
            {app.core.trackAmounts && <button className="icon-btn" aria-label={`Label info for ${f.name}`} onClick={() => setFacts(f)}><Icon n="edit" size={18} /></button>}
            <button className={`icon-btn ${f.fav ? "text-quick" : ""}`} aria-pressed={!!f.fav} aria-label={`Favorite ${f.name}`} onClick={() => store.set(P.patchFood(app, f.id, { fav: !f.fav }))}><Star on={f.fav} /></button>
            <button className="icon-btn" aria-label={`Remove ${f.name}`} onClick={() => store.set(P.patchFood(app, f.id, { archived: true, fav: false }), `${f.name} removed`)}><Icon n="x" size={18} /></button>
          </li>
        ))}
        {!foods.length && <li className="p-4 text-dim">Nothing here yet.</li>}
      </ul>
      {facts && <FactsSheet food={facts} onClose={() => setFacts(null)} />}
      <p className="mt-2 text-[14px] text-dim">Starred foods show first and feed the Favorites fill.</p>
    </div>
  );
}

function Grocery({ week, setWeek, today }: { week: string; setWeek: (w: string) => void; today: string }) {
  const { app } = useStore();
  const lines = P.groceryFor(app, week);
  const left = lines.filter((l) => !l.checked).length;
  return (
    <div className="mx-auto max-w-2xl">
      <div data-tour="grocery"><WeekNav week={week} setWeek={setWeek} today={today} title="Grocery" /></div>
      {!lines.length ? <p className="rounded-xl bg-panel p-4 text-dim">Pick foods in Today or fill the week, and the list builds itself.</p> : (
        <>
          <p className="mb-3 text-[15px] text-dim">{left ? `${left} of ${lines.length} left to get` : "All set"}. Counts are servings.</p>
          {MACROS.map((m) => {
            const ls = lines.filter((l) => l.food.macro === m);
            return ls.length > 0 && (
              <section key={m} className="mb-4">
                <h2 className="mb-1.5 flex items-center gap-2 text-xl"><Dot c={macroColor(m)} />{MACRO_NAMES[m]}</h2>
                <ul className="divide-y divide-line rounded-xl bg-panel">
                  {ls.map(({ food, count, checked }) => (
                    <li key={food.id} className="flex items-center pl-1.5"><Check square on={checked} label={food.name} onClick={() => store.set(P.toggleGrocery(app, week, food.id))} />
                      <span className={`flex-1 pl-1 text-[17px] ${checked ? "text-dim line-through" : ""}`}>{food.name}</span><span className="pr-4 font-display text-xl font-medium text-dim">{count}</span></li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

function DataSheet({ onClose }: { onClose: () => void }) {
  const { app, sync } = useStore();
  const [msg, setMsg] = useState("");
  const [pending, setPending] = useState<ReturnType<typeof P.parseBackup> | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const exportFile = async () => {
    const name = `hybrid-planner-${todayKey()}.json`;
    const json = P.exportJson(app);
    if (inClaude()) {
      const r = await claudeDownload(name, json);
      setMsg(r === "saved" ? "Backup saved." : r === "declined" ? "Export canceled." : "This view can't save files. Use Copy instead.");
      return;
    }
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMsg("Backup exported.");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(P.exportJson(app)); setMsg("Backup copied."); } catch { setMsg("Couldn't copy here. Use Export."); } };
  const status = { local: "Saved in this browser only. Export a backup now and then.", connecting: "Connecting to your account storage.", synced: "Saved to your account.", saving: "Saving to your account.", error: "Couldn't reach your account storage. Changes are kept in this browser." }[sync];
  return (
    <Sheet title="Settings" onClose={onClose}>
      <button type="button" role="switch" aria-checked={app.core.trackAmounts} onClick={() => store.set(P.patchCore(app, { trackAmounts: !app.core.trackAmounts }))} className="mb-5 flex min-h-14 w-full items-center gap-3 rounded-xl bg-raised px-4 py-2.5 text-left">
        <span className="flex-1"><span className="block text-[17px] font-medium">Record food amounts</span><span className="text-[14px] text-dim">Adds an amount to each food you pick, with a suggested portion.</span></span>
        <span className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 ${app.core.trackAmounts ? "justify-end bg-ink" : "bg-ground"}`}><span className={`size-6 rounded-full ${app.core.trackAmounts ? "bg-ground" : "bg-dim"}`} /></span>
      </button>
      {app.core.trackAmounts && <div className="-mt-2 mb-5"><p className="mb-1.5 text-[15px]">Suggested portions</p>
        <Seg label="Suggested portions" value={app.core.portionSize} options={[["smaller", "Smaller"], ["standard", "Standard"], ["larger", "Larger"]]} onChange={(portionSize) => store.set(P.patchCore(app, { portionSize }))} />
        <p className="mt-2 text-[14px] text-dim">Standard aims to hold your weight steady, based on your size, age, body fat and that day's training. Estimates, not medical advice. If you're pregnant, have diabetes, kidney disease or a history of disordered eating, use a dietitian's plan instead.</p></div>}
      <button className="btn mb-5 w-full" onClick={() => { onClose(); store.set(P.patchCore(app, { tourDone: false, checklistHidden: false })); }}>Replay the walkthrough</button>
      <h3 className="mb-1 text-xl">Backup</h3>
      <p className="mb-3 text-[15px] text-dim">{status}</p>
      {pending ? (
        <div className="space-y-2 rounded-lg bg-raised p-3">
          <p>Replace everything here with this backup? It holds {Object.keys(pending.weeks).length} edited weeks and {pending.core.foods.filter((f) => !f.archived).length} foods.</p>
          <div className="flex gap-2"><button className="btn flex-1 bg-ink text-ground" onClick={() => { store.set(pending, "Backup restored"); onClose(); }}>Replace</button><button className="btn flex-1 bg-panel" onClick={() => setPending(null)}>Cancel</button></div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-main col-span-2" onClick={exportFile}>Export JSON</button>
          <button className="btn" onClick={() => file.current?.click()}>Import JSON</button>
          <button className="btn" onClick={copy}>Copy JSON</button>
        </div>
      )}
      <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label="Import backup file" onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = "";
        if (!f) return;
        try { setPending(P.parseBackup(await f.text())); setMsg(""); } catch (err) { setMsg((err as Error).message); }
      }} />
      <p role="status" className="mt-3 text-[15px]">{msg}</p>
      <Brand />
    </Sheet>
  );
}
