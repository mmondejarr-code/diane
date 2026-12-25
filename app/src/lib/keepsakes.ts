import { cap, currentUser, demo, supabase } from "./db";
import { device, watchDevice } from "./device";

// What Diane has written for you is used from this device, so it's there at once, and kept with your account, so it's
// there on your next phone too. The account's copy is the true one, except for changes made here that haven't reached it.
const KEPT = /^((patterns|ask|moons|note):|lucid$)/;
const WAITING = "keep:waiting", DONE = "keep:done"; // changes still to send; whether this device has met the account's copy
let on = false, timer = 0;

watchDevice((k) => {
  if (demo || !KEPT.test(k)) return;
  const w = device.get<string[]>(WAITING, []); if (!w.includes(k)) device.set(WAITING, [...w, k]);
  if (on) { clearTimeout(timer); timer = window.setTimeout(() => { sendKeepsakes(); }, 1500); }
});

export async function sendKeepsakes(): Promise<void> {
  if (demo || !on) return;
  const keys = device.get<string[]>(WAITING, []); if (!keys.length) return;
  const was = new Map(keys.map((k) => [k, JSON.stringify(device.get<unknown>(k, null))]));
  try {
    const user = await currentUser(); if (!user) return;
    const rows = keys.filter((k) => was.get(k) !== "null").map((key) => ({ user_id: user.id, key, value: JSON.parse(was.get(key)!), updated_at: new Date().toISOString() }));
    const gone = keys.filter((k) => was.get(k) === "null");
    if (rows.length) { const { error } = await supabase!.from("keepsakes").upsert(rows).abortSignal(cap()); if (error) throw error; }
    if (gone.length) { const { error } = await supabase!.from("keepsakes").delete().in("key", gone).abortSignal(cap()); if (error) throw error; }
    // Anything that changed again meanwhile stays in line.
    device.set(WAITING, device.get<string[]>(WAITING, []).filter((k) => !was.has(k) || JSON.stringify(device.get<unknown>(k, null)) !== was.get(k)));
  } catch (e: any) { console.warn("keepsakes:", e?.message ?? e); } // they wait here for next time
}

const talk = (v: any): unknown[] => (Array.isArray(v) ? v : v?.talk ?? []);
export async function fetchKeepsakes(): Promise<void> {
  if (demo) return;
  on = false;
  const { data, error } = await supabase!.from("keepsakes").select("key, value").limit(1000).abortSignal(cap());
  if (error) { console.warn("keepsakes:", error.message); return; } // not set up yet, or no connection: this device's copy serves
  const theirs = new Map((data as { key: string; value: unknown }[]).filter((r) => KEPT.test(r.key)).map((r) => [r.key, r.value]));
  const waiting = new Set(device.get<string[]>(WAITING, [])), met = device.get(DONE, false);
  for (const [k, v] of theirs) {
    if (met && waiting.has(k)) continue;
    // The first time these two meet, the longer conversation is the one to keep.
    if (!met && k.startsWith("ask:") && talk(device.get<unknown>(k, null)).length > talk(v).length) { waiting.add(k); continue; }
    waiting.delete(k); device.set(k, v, true);
  }
  for (const k of device.keys()) if (KEPT.test(k) && !theirs.has(k)) { if (!met) waiting.add(k); else if (!waiting.has(k)) device.del(k, true); } // deleted from another device
  device.set(WAITING, [...waiting]); device.set(DONE, true);
  on = true; await sendKeepsakes();
}
