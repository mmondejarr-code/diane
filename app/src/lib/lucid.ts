import { post } from "./compose";
import { cap, currentUser, demo, supabase, type Entry } from "./db";
import { device } from "./device";
import { ui } from "./i18n";
import type { Reminders } from "./when";
import { wordsFor } from "./words";

// The lucid dreaming practice: off until you ask for it. Kept with your account, like the rest of what's yours.
export interface Practice { since: string; nights: string[]; bed?: string } // nights: the dreams where you knew
export const practice = () => device.get<Practice | null>("lucid", null);
export const setPractice = (p: Practice | null) => { if (p) device.set("lucid", p); else device.del("lucid"); };
export const stepOf = (p: Practice) => Math.min(3, Math.floor((Date.now() - +new Date(p.since)) / (7 * 864e5)));
export const wasLucid = (id: string) => !!practice()?.nights.includes(id);
export function markLucid(id: string, on: boolean) { const p = practice(); if (p) setPractice({ ...p, nights: on ? [...new Set([...p.nights, id])] : p.nights.filter((x) => x !== id) }); }

// What keeps turning up in your dreams: seeing it awake is the moment to ask.
export function dreamSigns(entries: Entry[], n = 4): string[] {
  const c = new Map<string, number>(), say = wordsFor(entries);
  for (const e of entries) if (e.kind === "dream") for (const s of new Set([...(e.signals?.symbols ?? []), ...(e.signals?.people ?? [])].map((x) => x.trim().toLowerCase()))) if (s) c.set(s, (c.get(s) ?? 0) + 1);
  return [...c].filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]).slice(0, n).map(([s]) => say(s));
}

// ---------- reminders ----------
export const usual: Reminders = { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: ui, checks: 3, night: "22:30", morning: null };
export type Can = "yes" | "home" | "no"; // "home": on iPhone, only once Diane is on the Home Screen
export const canRemind = (): Can => demo ? "no" : "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "yes" : /iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator as any).standalone ? "home" : "no";

export async function loadReminders(): Promise<{ set: Reminders | null; ready: boolean }> {
  if (demo) return { set: null, ready: false };
  const { data, error } = await supabase!.from("reminders").select("tz, lang, checks, night, morning").abortSignal(cap()).maybeSingle();
  if (error) { console.warn("reminders:", error.message); return { set: null, ready: false }; }
  return { set: data as Reminders | null, ready: true };
}
const phone = async () => (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription() ?? null;
export async function saveReminders(r: Reminders) {
  const user = await currentUser();
  const { error } = await supabase!.from("reminders").upsert({ ...r, tz: usual.tz, lang: ui, user_id: user!.id }).abortSignal(cap());
  if (error) throw error;
}
// Call it from a tap: that's when the phone lets us ask. "denied" means the phone's own settings have the last word.
export async function turnOnReminders(r: Reminders): Promise<"on" | "denied"> {
  const asked = Notification.requestPermission(); // before anything else, while the tap still counts
  if ((await asked) !== "granted") return "denied";
  const { key } = await post("/api/remind", { action: "key" }) as { key: string };
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error("no service worker")), 8000))]);
  const raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }));
  const user = await currentUser();
  await saveReminders(r);
  const { error } = await supabase!.from("push_subs").upsert({ endpoint: sub.endpoint, user_id: user!.id, sub: sub.toJSON() }).abortSignal(cap());
  if (error) throw error;
  return "on";
}
export const remindedHere = async () => canRemind() === "yes" && Notification.permission === "granted" && !!(await phone());
export async function turnOffReminders() {
  const sub = await phone(); if (!sub) return;
  if (supabase) await supabase.from("push_subs").delete().eq("endpoint", sub.endpoint).abortSignal(cap());
  await sub.unsubscribe();
}
export const testReminder = () => post("/api/remind", { action: "test", lang: ui });
