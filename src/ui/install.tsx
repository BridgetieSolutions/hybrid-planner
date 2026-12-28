import { useEffect, useState, type ReactNode } from "react";
import { inClaude } from "../storage/claudeArtifact";
import { AppIcon } from "./kit";

export const APP_URL = "https://planner.bridgetie.com";
const KEY = "hybrid-planner-in-browser";

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
/** Opened from the Home Screen icon rather than a browser tab. */
const installed = () => (navigator as { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches;
/** Browsers built into other apps can't add to the Home Screen. */
const inApp = /FBAN|FBAV|Instagram|LinkedInApp|Snapchat|TikTok|musical_ly|Line\//i.test(ua);

interface InstallEvent extends Event { prompt: () => Promise<void> }
let promptEvent: InstallEvent | null = null;
const waiting = new Set<() => void>();
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); promptEvent = e as InstallEvent; waiting.forEach((f) => f()); });

export function needsInstall(): boolean {
  if (installed() || inClaude() || !(isIOS || isAndroid)) return false;
  try { return !localStorage.getItem(KEY); } catch { return true; }
}

/** A phone browser tab, where the installed app's data can't be reached. */
export const inPhoneBrowser = () => !installed() && !inClaude() && (isIOS || isAndroid);

const ShareGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Share icon"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5.500v10.500h13V10H17" /></svg>
);
const PlusGlyph = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" role="img" aria-label="Add icon"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.500v7M8.500 12h7" /></svg>
);

function Step({ n, glyph, children }: { n: number; glyph: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-h-18 items-center gap-4 rounded-xl bg-panel px-4 py-3">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-ink text-ground">{glyph}</span>
      <span className="flex-1 text-[17px] leading-snug"><span className="sr-only">Step {n}: </span>{children}</span>
    </li>
  );
}

export function InstallGuide({ onContinue }: { onContinue: () => void }) {
  const [canPrompt, setCanPrompt] = useState(!!promptEvent);
  const [copied, setCopied] = useState("");
  useEffect(() => { const f = () => setCanPrompt(true); waiting.add(f); return () => void waiting.delete(f); }, []);
  const stay = () => { try { localStorage.setItem(KEY, "1"); } catch { /* ask again next time */ } onContinue(); };
  const copy = async () => { try { await navigator.clipboard.writeText(APP_URL); setCopied("Link copied. Paste it into " + (isIOS ? "Safari." : "Chrome.")); } catch { setCopied("The address is planner.bridgetie.com"); } };
  const browser = isIOS ? "Safari" : "Chrome";
  return (
    <main className="mx-auto max-w-md" style={{ paddingLeft: "max(16px, env(safe-area-inset-left, 0px))", paddingRight: "max(16px, env(safe-area-inset-right, 0px))", paddingTop: 28, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 32px)" }}>
      <div className="flex items-center gap-4">
        <AppIcon size={84} />
        <div><h1 className="text-[34px]">Hybrid Planner</h1><p className="text-dim">by Bridgetie</p></div>
      </div>
      <p className="mt-5 text-[17px]">Running, lifting, fueling and supplements on one schedule.</p>
      {inApp ? (
        <section className="mt-7"><h2 className="mb-3 text-[26px]">Open it in {browser} first</h2>
          <p className="mb-3 text-dim">This app's built-in browser can't add it to your Home Screen.</p>
          <button className="btn-main w-full" onClick={copy}>Copy the link</button><p role="status" className="mt-2 text-[15px]">{copied}</p></section>
      ) : canPrompt ? (
        <button className="btn-main mt-7 w-full" onClick={() => void promptEvent?.prompt()}>Install app</button>
      ) : (
        <section className="mt-7"><h2 className="mb-3 text-[26px]">Put it on your Home Screen</h2>
          {isIOS ? (
            <ol className="m-0 list-none space-y-1.5 p-0">
              <Step n={1} glyph={<ShareGlyph />}>Tap <b>Share</b>. Don't see it? Tap <b aria-label="the more button">•••</b> first.</Step>
              <Step n={2} glyph={<PlusGlyph />}>Scroll down and tap <b>Add to Home Screen</b>.</Step>
              <Step n={3} glyph={<b className="text-[17px]">Add</b>}>Keep <b>Open as Web App</b> on and tap <b>Add</b>. Then open it from your Home Screen.</Step>
            </ol>
          ) : (
            <ol className="m-0 list-none space-y-1.5 p-0">
              <Step n={1} glyph={<b className="text-2xl leading-none">⋮</b>}>Tap the <b>menu</b> button in Chrome.</Step>
              <Step n={2} glyph={<PlusGlyph />}>Tap <b>Add to Home screen</b>, then <b>Install</b>.</Step>
            </ol>
          )}
        </section>
      )}
      <p className="mt-5 text-[15px] text-dim">Free, no account. What you enter stays on your phone.</p>
      <button className="mt-3 min-h-11 text-[15px] text-dim underline underline-offset-4" onClick={stay}>Use it in the browser instead</button>
    </main>
  );
}
