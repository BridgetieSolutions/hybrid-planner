/**
 * Storage is record-based: one "core" record (food bank, template, stack, combos)
 * plus one record per week ("week-2026-12-28"). A Supabase version is one table
 * (user_id, key, rev, value) and one class implementing RemoteAdapter; no UI changes.
 */
export interface StoredRecord { rev: string; value: unknown }

export interface RemoteAdapter {
  /** Calls back with the full, confirmed set of records on connect and on every change. */
  subscribe(cb: (records: Record<string, StoredRecord>) => void, onError: () => void): () => void;
  save(key: string, rec: StoredRecord): Promise<void>;
}
