import { useState, type ReactNode } from "react";
import { addDays, monthDay } from "../domain/dates";
import { SECTIONS, SECTION_NAMES, bySection, listText, sectionOrder, type Section } from "../domain/shopping";
import * as P from "../state/planner";
import { store, useStore } from "../state/store";
import { Check, Icon, Sheet } from "./kit";

type Item = ReturnType<typeof P.shoppingFor>[number];

export function Grocery({ week, nav }: { week: string; nav: ReactNode }) {
  const { app } = useStore();
  const [order, setOrder] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const items = P.shoppingFor(app, week);
  const left = items.filter((i) => !i.checked);
  const text = `Groceries, ${monthDay(week)} to ${monthDay(addDays(week, 6))}\n\n${listText(left, app.core.aisles)}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); store.say(`Copied ${left.length} ${left.length === 1 ? "item" : "items"}`); } catch { store.say("Couldn't copy from this browser"); }
  };
  return (
    <div className="mx-auto max-w-2xl">
      <div data-tour="grocery">{nav}</div>
      {!items.length ? <p className="rounded-xl bg-panel p-4 text-dim">Pick foods in Today or fill the week, and the list builds itself.</p> : (
        <>
          <p className="mb-3 text-[15px] text-dim">{left.length ? `${left.length} of ${items.length} left to get` : "All set"}. Check off what you already have, then copy the rest.</p>
          <div className="mb-5 grid grid-cols-2 gap-2">
            <button className="btn-main" disabled={!left.length} onClick={() => void copy()}>Copy list</button>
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
      {order && <OrderSheet onClose={() => setOrder(false)} />}
      {item && <ItemSheet item={item} onClose={() => setItem(null)} />}
    </div>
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
