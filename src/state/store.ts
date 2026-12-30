import { useSyncExternalStore } from "react";
import type { AppState, CoreData, WeekData } from "../domain/types";
import { defaultCore } from "../domain/defaults";
import { connectClaude } from "../storage/claudeArtifact";
import { localStore, type LocalRecord } from "../storage/local";
import type { RemoteAdapter } from "../storage/types";
import { todayKey } from "../domain/dates";
import { emptyWeek, initialState, repairCut, uid } from "./planner";

export type SyncStatus = "local" | "connecting" | "synced" | "saving" | "error";
export interface Toast { id: string; text: string; undo?: AppState }
interface Snapshot { app: AppState; toast: Toast | null; sync: SyncStatus }

const WEEK = "week-";
const toRecords = (s: AppState): Record<string, unknown> => ({
  core: s.core, ...Object.fromEntries(Object.entries(s.weeks).map(([k, w]) => [WEEK + k, w])),
});

class Store {
  private snap: Snapshot;
  private recs: Record<string, LocalRecord>;
  private subs = new Set<() => void>();
  private remote: RemoteAdapter | null = null;
  private ready = false; // remote has answered at least once
  private queue = new Set<string>();
  private busy = false;
  private timer = 0;

  constructor() {
    this.recs = localStore.loadAll();
    let app = initialState();
    for (const [k, r] of Object.entries(this.recs)) app = this.adopt(app, k, r.value);
    this.snap = { app, toast: null, sync: "local" };
    const fixed = repairCut(app, todayKey());
    if (fixed !== app) this.set(fixed, "Tuesday's Full Body A is complete again");
    void this.connect();
  }

  private adopt(app: AppState, key: string, value: unknown): AppState {
    if (key === "core") return { ...app, core: { ...defaultCore(), ...(value as CoreData) } };
    if (key.startsWith(WEEK)) return { ...app, weeks: { ...app.weeks, [key.slice(WEEK.length)]: { ...emptyWeek(), ...(value as WeekData) } } };
    return app;
  }

  private async connect() {
    try { this.remote = await connectClaude(); } catch { this.remote = null; }
    if (!this.remote) return;
    this.emit({ sync: "connecting" });
    this.remote.subscribe((all) => {
      let app = this.snap.app;
      for (const [k, r] of Object.entries(all)) {
        const mine = this.recs[k];
        if (mine?.rev === r.rev) { if (mine.base !== r.rev) this.keep(k, { ...mine, base: r.rev }); continue; }
        // Unsent local edits built on this exact remote version win; otherwise another device moved on, so take theirs.
        if (mine && mine.base === r.rev) { this.queue.add(k); continue; }
        if (this.ready && this.queue.has(k)) continue;
        this.keep(k, { rev: r.rev, value: r.value, base: r.rev });
        app = this.adopt(app, k, r.value);
      }
      if (!this.ready) for (const k of Object.keys(this.recs)) if (!all[k]) this.queue.add(k);
      this.ready = true;
      this.emit({ app, sync: this.queue.size ? "saving" : "synced" });
      this.schedule();
    }, () => { this.ready = false; this.emit({ sync: "error" }); });
  }

  private keep(k: string, r: LocalRecord) { this.recs[k] = r; localStore.save(k, r); }

  private schedule() {
    if (!this.ready || !this.queue.size) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), 500);
  }
  private async flush() {
    if (this.busy || !this.remote) return;
    this.busy = true;
    try {
      while (this.queue.size) {
        const k = [...this.queue][0];
        const { rev, value } = this.recs[k];
        await this.remote.save(k, { rev, value });
        this.recs[k] = { ...this.recs[k], base: rev };
        localStore.save(k, this.recs[k]);
        if (this.recs[k].rev === rev) this.queue.delete(k);
      }
      this.emit({ sync: "synced" });
    } catch { this.emit({ sync: "error" }); }
    this.busy = false;
  }

  private emit(p: Partial<Snapshot>) { this.snap = { ...this.snap, ...p }; this.subs.forEach((f) => f()); }

  /** Commit a new state. Only records that changed are written. */
  set = (next: AppState, toast?: string) => {
    const prev = this.snap.app;
    if (next === prev) return;
    const before = toRecords(prev);
    const after = toRecords(next);
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if (before[k] === after[k]) continue;
      const value = after[k] ?? emptyWeek(); // week dropped by undo/import: blank it
      this.keep(k, { rev: uid(), value, base: this.recs[k]?.base });
      this.queue.add(k);
    }
    this.emit({
      app: next,
      toast: toast ? { id: uid(), text: toast, undo: prev } : this.snap.toast && { ...this.snap.toast, undo: undefined },
      ...(this.ready ? { sync: "saving" as const } : {}),
    });
    this.schedule();
  };
  say = (text: string) => this.emit({ toast: { id: uid(), text } });
  undo = () => { const u = this.snap.toast?.undo; if (u) this.set(u); this.emit({ toast: null }); };
  dismiss = () => this.emit({ toast: null });
  get = () => this.snap;
  subscribe = (f: () => void) => { this.subs.add(f); return () => void this.subs.delete(f); };
}

export const store = new Store();
export const useStore = () => useSyncExternalStore(store.subscribe, store.get);
