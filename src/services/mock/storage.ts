import type { SnapshotStorage } from "./context";
import type { DemoSnapshot } from "./database";

const KEY = "rexal-demo-data";
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

/**
 * Keeps demo changes for the lifetime of the browser tab. It only ever holds
 * fictional records, and a full or blocked storage must never break the app.
 */
export const sessionSnapshotStorage: SnapshotStorage = {
  load() {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return undefined;
      const snapshot = JSON.parse(raw) as DemoSnapshot;
      // Old snapshots would show a security console with nothing recent in it.
      const usable = snapshot.format === 1 && Date.now() - snapshot.epoch < MAX_AGE_MS;
      return usable ? snapshot : undefined;
    } catch {
      return undefined;
    }
  },
  save(snapshot) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(snapshot));
    } catch {
      // Storage is full or unavailable. The demo carries on in memory.
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was stored.
    }
  },
};
