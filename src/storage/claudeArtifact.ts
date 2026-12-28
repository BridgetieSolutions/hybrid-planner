/** Private per-user storage when the app runs as a hosted Claude artifact. Unused in a normal deploy. */
import type { RemoteAdapter, StoredRecord } from "./types";

type Use = (name: string) => Promise<any>;
const use = (): Use | undefined => (globalThis as any).window?.claude?.use;

export async function connectClaude(): Promise<RemoteAdapter | null> {
  const u = use();
  if (!u) return null;
  const [db, user] = await Promise.all([u("db"), u("user")]);
  const id = await user?.id();
  if (!db || !id) return null;
  const col = db.collection(`data/users/${id}`);
  return {
    subscribe(cb, onError) {
      return col.onSnapshot((snap: any) => {
        if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
        const out: Record<string, StoredRecord> = {};
        for (const d of snap.docs) {
          const { rev, json } = d.data();
          try { out[d.id] = { rev, value: JSON.parse(json) }; } catch { /* skip unreadable */ }
        }
        cb(out);
      }, onError);
    },
    save: (key, rec) => col.doc(key).set({ rev: rec.rev, json: JSON.stringify(rec.value) }),
  };
}

/** Returns false when the host can't save files. */
export async function claudeDownload(filename: string, data: string): Promise<"saved" | "declined" | "unavailable"> {
  const dl = await use()?.("downloads");
  if (!dl) return "unavailable";
  try { await dl.save({ filename, data }); return "saved"; }
  catch (e: any) { return e?.code === "declined" ? "declined" : "unavailable"; }
}
export const inClaude = () => !!use();
