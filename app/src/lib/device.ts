// What stays on this device (drafts, readings, notes). Every key carries the signed-in person's id,
// so two people sharing a phone never see each other's words, and signing out can clear one person's.
let uid = "";
export const setDeviceUser = (id: string | null | undefined) => { uid = id ?? ""; };
const prefix = () => `diane:u:${uid}:`;

export const device = {
  get<T>(k: string, fallback: T): T { try { const v = JSON.parse(localStorage.getItem(prefix() + k) ?? "null"); return (v ?? fallback) as T; } catch { return fallback; } },
  // Full storage or private browsing must never break what the person is doing.
  set(k: string, v: unknown) { try { localStorage.setItem(prefix() + k, JSON.stringify(v)); } catch { /* it just isn't kept */ } },
  del(k: string) { localStorage.removeItem(prefix() + k); },
  keys: () => Object.keys(localStorage).filter((k) => k.startsWith(prefix())).map((k) => k.slice(prefix().length)),
};
