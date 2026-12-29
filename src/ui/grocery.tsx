import { useState, type ReactNode } from "react";
import { addDays, monthDay } from "../domain/dates";
import { SECTIONS, SECTION_NAMES, bySection, listText, sectionOrder, type Section } from "../domain/shopping";
import { APPS, APP_IDS, DEFAULT_ASK, botId, sendLink, sendText, type AppId } from "../domain/send";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Icon, Sheet } from "./kit";

type Item = ReturnType<typeof P.shoppingFor>[number];

export function Grocery({ week, nav }: { week: string; nav: ReactNode }) {
  const { app } = useStore();
  const [order, setOrder] = useState(false);
  const [choose, setChoose] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const items = P.shoppingFor(app, week);
  const left = items.filter((i) => !i.checked);
  const text = `Groceries, ${monthDay(week)} to ${monthDay(addDays(week, 6))}\n\n${listText(left, app.core.aisles)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); store.say(`Copied ${left.length} ${left.length === 1 ? "item" : "items"}`); } catch { store.say("Couldn't copy from this browser"); }
  };
  const to = app.core.sendTo, target = to.app && APPS[to.app];
  const link = left.length ? sendLink(to, left, app.core.aisles) : null;
  const full = sendText(left, app.core.aisles, to.ask);
  /** The list is always copied too, so nothing is lost if the other app opens empty. */
  const keepCopy = () => { navigator.clipboard?.writeText(full).then(() => store.say(target?.pasteOnly || !link ? "List copied. Paste it in" : "Check it, then tap Send. The list is copied too"), () => {}); };
  const share = async () => {
    if (!navigator.share) return keepCopy();
    try { await navigator.share({ text: full }); } catch { /* closed without sharing */ }
  };
  const wide = "btn-main flex-1";
  return (
    <div className="mx-auto max-w-2xl">
      <div data-tour="grocery">{nav}</div>
      {!items.length ? <p className="rounded-xl bg-panel p-4 text-dim">Pick foods in Today or fill the week, and the list builds itself.</p> : (
        <>
          <p className="mb-3 text-[15px] text-dim">{left.length ? `${left.length} of ${items.length} left to get` : "All set"}. Check off what you already have, then send the rest.</p>
          <div className="mb-2 flex gap-2">
            {!target || !left.length ? <button className={wide} disabled={!left.length} onClick={() => setChoose(true)}>Send list to an assistant</button>
              : link ? <a className={`${wide} flex items-center justify-center`} href={link} {...(link.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={keepCopy}>Send to {target.name}</a>
              : <button className={wide} onClick={() => void share()}>{to.app === "share" ? "Share list" : `Share list to ${target.name}`}</button>}
            {target && <button className="btn" aria-label="Change where the list goes" onClick={() => setChoose(true)}>Change</button>}
          </div>
          <div className="mb-5 grid grid-cols-2 gap-2">
            <button className="btn" disabled={!left.length} onClick={() => void copy()}>Copy list</button>
            <button className="btn" onClick={() => setOrder(true)}><Icon n="move" size={18} />Store order</button>
          </div>
          {bySection(items, app.core.aisles).map((g) => (
            <section key={g.section} className="mb-4">
              <h2 className="mb-1.5 text-xl">{SECTION_NAMES[g.section]}</h2>
              <ul className="divide-y divide-line rounded-xl bg-panel">
                {(g.items as Item[]).map((i) => (
                  <li key={i.key} className="flex items-center pl-1.5"><Check square on={i.checked} label={i.name} onClick={() => store.set(P.toggleGrocery(app, week, i.key))} />
                    <button className="flex min-h-12 flex-1 items-center gap-3 py-1.5 pr-4 pl-1 text-left" aria-label={`${i.name}, ${i.qty}. Change section`} onClick={() => setItem(i)}>
                      <span className="flex-1"><span className={`block text-[17px] ${i.checked ? "text-dim line-through" : ""}`}>{i.name}</span>{i.staple && !i.checked && <span className="block text-[14px] text-dim">You may already have this</span>}</span>
                      <span className={`max-w-[45%] text-right font-display text-lg font-medium ${i.checked ? "text-dim" : ""}`}>{i.qty}</span>
                    </button></li>
                ))}
              </ul>
            </section>
          ))}
          <p className="text-[14px] text-dim">Amounts are for one person and rounded up. Meat is raw weight. {app.core.profile ? "They come from your suggested portions, or what you recorded." : "Finish setup on the Plan tab to size them to you."}</p>
        </>
      )}
      {choose && <SendSheet onClose={() => setChoose(false)} />}
      {order && <OrderSheet onClose={() => setOrder(false)} />}
      {item && <ItemSheet item={item} onClose={() => setItem(null)} />}
    </div>
  );
}

function SendSheet({ onClose }: { onClose: () => void }) {
  const { app } = useStore();
  const to = app.core.sendTo;
  const [pick, setPick] = useState<AppId>(to.app ?? "grokbot");
  const [ask, setAsk] = useState(to.ask);
  const [bot, setBot] = useState(to.bot ?? "");
  const id = botId(bot), bad = pick === "grokbot" && !!bot.trim() && !id;
  const save = () => { store.set(P.patchCore(store.get().app, { sendTo: { app: pick, ask: ask.trim(), ...(id ? { bot: id } : {}) } }), `Your list now goes to ${APPS[pick].name}`); onClose(); };
  return (
    <Sheet title="Send my list to" onClose={onClose}>
      <div className="space-y-1.5" role="radiogroup" aria-label="Assistant">
        {APP_IDS.map((a) => <button key={a} type="button" role="radio" aria-checked={pick === a} onClick={() => setPick(a)} className={`flex min-h-13 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left ${pick === a ? "bg-ink text-ground" : "bg-raised"}`}><span className="flex-1"><span className="block text-[17px] font-medium">{APPS[a].name}</span><span className={`text-[14px] ${pick === a ? "" : "text-dim"}`}>{APPS[a].note}</span></span>{pick === a && <Icon n="check" size={20} />}</button>)}
      </div>
      {pick === "grokbot" && <label className="mt-4 block text-[14px] text-dim">Which bot (optional)<input className="field mt-1 text-ink" placeholder="Paste the bot's link" value={bot} autoCapitalize="off" autoCorrect="off" onChange={(e) => setBot(e.target.value)} />
        <span className="mt-1 block">{bad ? <span className="text-warn">That doesn't look like a bot link.</span> : "Leave empty for your main bot. For another one: in Grok Bot, tap the bot's name, Share, Copy link."}</span></label>}
      <label className="mt-4 block text-[14px] text-dim">What to ask it to do<textarea className="field mt-1 text-ink" rows={3} maxLength={300} value={ask} onChange={(e) => setAsk(e.target.value)} /></label>
      {ask.trim() !== DEFAULT_ASK && <button type="button" className="min-h-11 text-[14px] text-dim underline underline-offset-4" onClick={() => setAsk(DEFAULT_ASK)}>Use the original wording</button>}
      <button className="btn-main mt-3 w-full" disabled={bad} onClick={save}>Save</button>
      <p className="mt-2 text-[13px] text-dim">Only the grocery list is passed along. Whether an assistant can fill a store cart depends on the assistant.</p>
    </Sheet>
  );
}

function OrderSheet({ onClose }: { onClose: () => void }) {
  const { app } = useStore();
  const list = sectionOrder(app.core.aisles);
  return (
    <Sheet title="Store order" onClose={onClose}>
      <p className="mb-3 text-[15px] text-dim">Put these in the order you walk your store. Set it once and every list follows it.</p>
      <ol className="space-y-1.5">
        {list.map((s, k) => (
          <li key={s} className="flex items-center rounded-lg bg-raised pl-3"><span className="w-7 text-[15px] text-dim">{k + 1}</span><span className="flex-1 text-[17px]">{SECTION_NAMES[s]}</span>
            <button className="icon-btn" aria-label={`Move ${SECTION_NAMES[s]} up`} disabled={k === 0} onClick={() => store.set(P.moveSection(store.get().app, k, -1))}><span className="rotate-90"><Icon n="left" /></span></button>
            <button className="icon-btn" aria-label={`Move ${SECTION_NAMES[s]} down`} disabled={k === list.length - 1} onClick={() => store.set(P.moveSection(store.get().app, k, 1))}><span className="rotate-90"><Icon n="right" /></span></button></li>
        ))}
      </ol>
      <button className="btn-main mt-4 w-full" onClick={onClose}>Done</button>
    </Sheet>
  );
}

function ItemSheet({ item, onClose }: { item: Item; onClose: () => void }) {
  return (
    <Sheet title={item.name} onClose={onClose}>
      <p className="text-[17px]">{item.qty}, for {item.meals} {item.meals === 1 ? "meal" : "meals"} this week</p>
      <label className="mt-4 block text-[14px] text-dim">Where it is in your store
        <select className="field mt-1 text-ink" value={item.section} onChange={(e) => { store.set(P.setSection(store.get().app, item.key, e.target.value as Section), `${item.name} moved to ${SECTION_NAMES[e.target.value as Section]}`); onClose(); }}>
          {SECTIONS.map((s) => <option key={s} value={s}>{SECTION_NAMES[s]}</option>)}
        </select>
      </label>
    </Sheet>
  );
}
