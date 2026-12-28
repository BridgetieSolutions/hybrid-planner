import type { StoredRecord } from "./types";

const PREFIX = "hybrid-planner:";
export interface LocalRecord extends StoredRecord { base?: string } // base = last rev confirmed by the remote

export const localStore = {
  loadAll(): Record<string, LocalRecord> {
    const out: Record<string, LocalRecord> = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith(PREFIX)) out[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k)!);
      }
    } catch { /* blocked or corrupt: start clean */ }
    return out;
  },
  save(key: string, rec: LocalRecord): boolean {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(rec)); return true; } catch { return false; }
  },
};
