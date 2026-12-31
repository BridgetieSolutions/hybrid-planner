import { useCallback, useEffect, useRef, useState } from "react";

declare const __BUILT__: string;
/** When this copy of the app was made. Two phones showing the same time are on the same version. */
export const builtAt = () => new Date(__BUILT__).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export const bundleIn = (html: string) => html.match(/assets\/(index-[\w-]+\.js)/)?.[1];
const running = () => [...document.scripts].map((s) => bundleIn(s.src)).find(Boolean);
const TRIED = "hybrid-planner-update";

/** The published version's name if it's not the one running. */
export async function findUpdate(): Promise<string | null> {
  const mine = running();
  if (!mine) return null; // development, or the single-file copy
  try { const r = await fetch(`./?v=${Date.now()}`, { cache: "no-store" }); const next = r.ok ? bundleIn(await r.text()) : undefined; return next && next !== mine ? next : null; } catch { return null; }
}
export function applyUpdate(next: string) {
  try { sessionStorage.setItem(TRIED, next); } catch { /* private window */ }
  location.replace(`./?u=${next.slice(6, 14)}`); // a fresh address, so no cache can answer with the old page
}
/** Reloading mid-workout or mid-typing would lose someone's place. */
const busy = () => !!document.querySelector("dialog[open],[role=dialog]") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");

/**
 * iPhones keep a home-screen app in memory for days, so opening it doesn't load a new version. Check on opening and every half hour.
 * Coming back to the app with nothing open updates by itself; otherwise `ready` shows a button.
 */
export function useUpdate(calm: boolean) {
  const [ready, setReady] = useState<string | null>(null);
  const ok = useRef(calm); ok.current = calm;
  const check = useCallback(async (auto: boolean) => {
    const next = await findUpdate();
    if (!next) return setReady(null);
    let tried = false; try { tried = sessionStorage.getItem(TRIED) === next; } catch { /* private window */ }
    if (auto && !tried && ok.current && !busy()) applyUpdate(next); else setReady(next);
  }, []);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("u")) history.replaceState(null, "", location.pathname + location.hash);
    void check(true);
    const back = () => { if (document.visibilityState === "visible") void check(true); };
    const timer = setInterval(() => { if (document.visibilityState === "visible") void check(false); }, 30 * 60_000);
    document.addEventListener("visibilitychange", back); addEventListener("pageshow", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); removeEventListener("pageshow", back); };
  }, [check]);
  return ready;
}

export function UpdateBar({ next }: { next: string }) {
  return <div className="mb-3 flex items-center gap-3 rounded-xl bg-raised py-1.5 pr-1.5 pl-3.5"><span className="flex-1 text-[15px]">A new version is ready</span><button className="btn bg-ink text-ground" onClick={() => applyUpdate(next)}>Update</button></div>;
}

export function VersionRow() {
  const [msg, setMsg] = useState("");
  const look = async () => { setMsg("Checking..."); const n = await findUpdate(); if (n) applyUpdate(n); else setMsg(navigator.onLine ? "You have the newest version." : "You're offline. Try again later."); };
  return (
    <section className="mt-6"><h3 className="mb-1 text-xl">Version</h3>
      <p className="mb-2 text-[15px] text-dim">From {builtAt()}. {msg || "It updates itself when you open the app. Your data stays."}</p>
      <button className="btn w-full" onClick={() => void look()}>Check for an update</button></section>
  );
}
