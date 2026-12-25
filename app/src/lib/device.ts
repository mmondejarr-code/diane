// What stays on this device (drafts, readings, notes). Every key carries the signed-in person's id,
// so two people sharing a phone never see each other's words, and signing out can clear one person's.
let uid = "";
export const setDeviceUser = (id: string | null | undefined) => { uid = id ?? ""; if (uid) try { localStorage.setItem("diane:last", uid); } catch { /* full */ } };
// With no connection we may not be able to ask who is signed in: the last person here, if they never signed out.
export const lastUser = () => { uid ||= localStorage.getItem("diane:last") ?? ""; return !!uid; };
const prefix = () => `diane:u:${uid}:`;

// Told of every change, except the quiet ones.
let watcher: ((k: string) => void) | null = null;
export const watchDevice = (f: (k: string) => void) => { watcher = f; };

export const device = {
  get<T>(k: string, fallback: T): T { try { const v = JSON.parse(localStorage.getItem(prefix() + k) ?? "null"); return (v ?? fallback) as T; } catch { return fallback; } },
  // Full storage or private browsing must never break what the person is doing.
  set(k: string, v: unknown, quiet = false) { try { localStorage.setItem(prefix() + k, JSON.stringify(v)); } catch { /* it just isn't kept */ } if (!quiet) watcher?.(k); },
  del(k: string, quiet = false) { localStorage.removeItem(prefix() + k); if (!quiet) watcher?.(k); },
  keys: () => Object.keys(localStorage).filter((k) => k.startsWith(prefix())).map((k) => k.slice(prefix().length)),
};

// Everything of this person's on this device, and the lock with it. Called on signing out and on deleting the account.
export function clearDevice() {
  device.keys().forEach((k) => device.del(k, true)); // only from here: the account keeps its copy
  for (const k of ["diane:lock", "diane:lock-tries", "diane:last"]) localStorage.removeItem(k);
}

// Before keys carried an id, these were shared by whoever used the phone. If someone is already signed in when the app
// updates they are theirs; otherwise nobody can say whose they are, and they go.
const OLD = /^diane:(patterns|ask|moons|note):/;
export function adoptOldKeys() {
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith("diane:reading:")) localStorage.removeItem(k);
    if (!OLD.test(k)) continue;
    const mine = prefix() + k.slice("diane:".length);
    if (uid && localStorage.getItem(mine) === null) localStorage.setItem(mine, localStorage.getItem(k)!);
    localStorage.removeItem(k);
  }
}
