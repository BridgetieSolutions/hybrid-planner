import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Macro, SessionType } from "../domain/types";
import { isRun } from "../domain/engine";

const PATHS = {
  today: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  week: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  share: "M12 15V3m0 0L8 7m4-4 4 4M7 10H5.5v10.5h13V10H17",
  play: "M8 5v14l11-7z",
  plan: "M4 20V10M10 20V4M16 20v-8M21 20H3",
  food: "M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7h3m0-7v18",
  cart: "M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01",
  check: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  left: "m14 6-6 6 6 6", right: "m10 6 6 6-6 6",
  move: "M4 8h14m0 0-4-4m4 4-4 4M20 16H6m0 0 4-4m-4 4 4 4",
  edit: "M4 20h4L19 9l-4-4L4 16z",
  x: "M6 6l12 12M18 6 6 18",
  data: "M12 3v11m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  warn: "M12 4 2.5 20h19zM12 10v4M12 17h.01",
};
export const Icon = ({ n, size = 22 }: { n: keyof typeof PATHS; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[n]} /></svg>
);
export const Star = ({ on }: { on?: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.500 9.700l5.900-.8z" />
  </svg>
);

export const sessionColor = (t: SessionType) => (t === "mobility" ? "var(--color-dim)" : isRun({ type: t }) ? "var(--color-run)" : "var(--color-lift)");
export const macroColor = (m: Macro) => `var(--color-${m})`;
export const Dot = ({ c }: { c: string }) => <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: c }} />;

export function Check({ on, onClick, label, square }: { on: boolean; onClick: () => void; label: string; square?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className="flex size-11 shrink-0 items-center justify-center">
      <span className={`flex size-6 items-center justify-center border-2 ${square ? "rounded" : "rounded-full"} ${on ? "border-ink bg-ink text-ground" : "border-dim"}`}>
        {on && <Icon n="check" size={16} />}
      </span>
    </button>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-raised p-1">
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
          className={`min-h-10 flex-1 rounded-md px-3 text-[15px] font-medium ${v === value ? "bg-ink text-ground" : "text-dim"}`}>{t}</button>
      ))}
    </div>
  );
}

export function Sheet({ title, onClose, children, action }: { title: string; onClose: () => void; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="mx-auto mt-auto mb-0 w-full max-w-xl overflow-hidden rounded-t-2xl bg-panel p-0 text-ink sm:mb-auto sm:rounded-2xl">
      <div className="flex max-h-[84dvh] flex-col">
        <div className="flex items-center gap-2 py-2 pr-2 pl-4">
          <h2 className="flex-1 text-2xl" tabIndex={-1} autoFocus style={{ outline: "none" }}>{title}</h2>
          {action}
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon n="x" /></button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-4 pt-1" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" }}>{children}</div>
      </div>
    </dialog>
  );
}

/** Bridgetie app mark: same bridge on every app, only the cable changes. */
export const AppIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 512 512" className="shrink-0" aria-hidden="true"><rect width="512" height="512" rx="112" fill="#FBF7F0" /><g transform="translate(0 -30)" fill="none" stroke="#3B2F2A" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round"><path d="M84 340H428M156 172V400M356 206V400" /><path d="M156 262H206L234 204L272 304L296 262H356" stroke="#B5553A" strokeWidth="28" /></g></svg>
);

/** Phone share sheet when there is one, otherwise copy the link. */
export function ShareButton() {
  const [msg, setMsg] = useState("");
  const share = async () => {
    const url = "https://planner.bridgetie.com";
    if (navigator.share) { try { await navigator.share({ title: "Hybrid Planner by Bridgetie", url }); } catch { /* closed without sharing */ } return; }
    try { await navigator.clipboard.writeText(url); setMsg("Link copied"); } catch { setMsg("planner.bridgetie.com"); }
  };
  return <span className="ml-auto flex items-center gap-2"><span role="status">{msg}</span><button type="button" className="btn text-ink" onClick={share}>Share app</button></span>;
}
export const Brand = () => (
  <div className="mt-6 flex items-center gap-3 text-[14px] text-dim">
    <AppIcon size={40} />
    <span><b className="block text-[16px] font-semibold text-ink">Hybrid Planner</b>by <a className="underline underline-offset-4" href="https://bridgetie.com" target="_blank" rel="noopener noreferrer">Bridgetie</a></span>
    <ShareButton />
  </div>
);
