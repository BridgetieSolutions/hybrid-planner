/** A workout packed into a link. Everything sits after the "#", so it never reaches a server. Weights and logs are never included. */
import { customExercise, findExercise, BLOCKS, PATTERNS } from "./exercises";
import { SESSION_NAMES } from "./defaults";
import { isRun } from "./engine";
import type { Block, Exercise, LiftItem, Pattern, Session, SessionType, TimeSlot } from "./types";

export interface SharedWorkout {
  type: SessionType; title: string; date: string; time: TimeSlot;
  miles?: number; pace?: string; hr?: string; notes?: string;
  items: Omit<LiftItem, "id" | "log">[];
  custom: Exercise[]; // the sender's own exercises that this workout uses
}
export const SHARE_BASE = "https://planner.bridgetie.com/";

const enc = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const dec = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function shareLink(s: Session, custom: Exercise[] = []): string {
  const items = (s.items ?? []).map((i) => [i.ex, BLOCKS.indexOf(i.block), i.sets, i.lo, i.hi, i.left ?? -1, i.rest]);
  const own = custom.filter((e) => s.items?.some((i) => i.ex === e.id)).map((e) => [e.id, e.name, e.pattern]);
  const data = { v: 1, t: s.type, n: s.title, d: s.date, h: s.time, m: s.miles, p: s.pace, r: s.hr, o: s.notes || undefined, i: items.length ? items : undefined, x: own.length ? own : undefined };
  return `${SHARE_BASE}#w=${enc(JSON.stringify(data))}`;
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const whole = (v: unknown, a: number, b: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(b, Math.max(a, Math.round(v))) : undefined);

/** Reads a link, or a message with the link in it. Links come from other people, so every field is checked. */
export function readShare(input: string): SharedWorkout | null {
  const code = input.match(/#w=([A-Za-z0-9_-]{10,20000})/)?.[1];
  if (!code) return null;
  let d: any;
  try { d = JSON.parse(dec(code)); } catch { return null; }
  if (!d || d.v !== 1 || typeof d.t !== "string" || !Object.hasOwn(SESSION_NAMES, d.t) || !/^\d{4}-\d\d-\d\d$/.test(d.d) || Number.isNaN(Date.parse(d.d))) return null;
  const type = d.t as SessionType;
  const custom: Exercise[] = (Array.isArray(d.x) ? d.x : []).slice(0, 30).flatMap((x: unknown) => {
    if (!Array.isArray(x)) return [];
    const id = text(x[0], 80), name = text(x[1], 60);
    return id && /^c-[a-z0-9-]+$/.test(id) && name && PATTERNS.includes(x[2] as Pattern) ? [customExercise(id, name, x[2] as Pattern)] : [];
  });
  const items = (isRun({ type }) || !Array.isArray(d.i) ? [] : d.i).slice(0, 30).flatMap((x: unknown) => {
    if (!Array.isArray(x)) return [];
    const ex = text(x[0], 80), block = BLOCKS[x[1] as number] as Block | undefined;
    if (!ex || !block || findExercise(ex, custom).name === "Removed exercise") return [];
    const lo = whole(x[3], 1, 600) ?? 8, left = whole(x[5], -1, 5);
    return [{ ex, block, sets: whole(x[2], 1, 12) ?? 3, lo, hi: Math.max(lo, whole(x[4], 1, 600) ?? lo), ...(left !== undefined && left >= 0 ? { left } : {}), rest: whole(x[6], 0, 600) ?? 90 }];
  });
  const miles = typeof d.m === "number" && d.m > 0 && d.m <= 100 ? Math.round(d.m * 10) / 10 : undefined;
  return { type, title: text(d.n, 60) ?? SESSION_NAMES[type], date: d.d, time: d.h === "PM" ? "PM" : "AM", ...(isRun({ type }) ? { miles, pace: text(d.p, 20), hr: text(d.r, 20) } : {}), notes: text(d.o, 400), items, custom };
}
