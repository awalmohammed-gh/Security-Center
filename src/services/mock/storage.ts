import type { SignInState, SignInStorage, SnapshotStorage } from "./context";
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

const SIGN_IN_KEY = "rexal-demo-sign-in";

/**
 * Remembers which fictional member is signed in, so a page refresh does not
 * sign them out. There is no token in it, and nothing here grants real access.
 */
export const sessionSignInStorage: SignInStorage = {
  load() {
    try {
      const raw = sessionStorage.getItem(SIGN_IN_KEY);
      return raw ? (JSON.parse(raw) as SignInState) : undefined;
    } catch {
      return undefined;
    }
  },
  save(state) {
    try {
      sessionStorage.setItem(SIGN_IN_KEY, JSON.stringify(state));
    } catch {
      // The sign-in then lasts until the page is refreshed.
    }
  },
};
