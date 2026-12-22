import { addEntry, accessToken, listEntries, updateEntry, type Entry, type Profile } from "./db";
import { skyAt } from "./sky";
import { here, placeName, weatherAt } from "./geo";
import { searchLocal } from "./library";
import { t, ui } from "./i18n";

export const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function post(path: string, body: unknown) {
  const token = await accessToken();
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const raw = await r.text();
  let j: any = {}; try { j = JSON.parse(raw); } catch { /* Vercel's own error page, not ours */ }
  // When the platform itself fails, it names the reason in capitals (e.g. FUNCTION_INVOCATION_TIMEOUT): show that.
  if (!r.ok) throw new Error(j.error ?? t(`Diane is resting (${r.status} ${raw.match(/[A-Z]+(?:_[A-Z]+){2,}/)?.[0] ?? ""}).`, `Diane está descansando (${r.status} ${raw.match(/[A-Z]+(?:_[A-Z]+){2,}/)?.[0] ?? ""}).`).replace(" ).", ")."));
  return j;
}

// Save first (the entry must never be lost), then ask Diane.
export async function saveAndAsk(kind: Entry["kind"], text: string, profile: Profile | null) {
  const sky = skyAt(new Date(), profile?.chart);
  const loc = await here();
  const [name, weather] = loc ? await Promise.all([placeName(loc.lat, loc.lon), weatherAt(loc.lat, loc.lon)]) : ["", null];
  const entry = await addEntry({ kind, text, sky, place: loc ? { name, ...loc } : null, weather, thread: [], asking: false });
  return askDiane(entry, profile);
}

// One turn from Diane: a reply, maybe a question, and the entry's signals read from the whole exchange.
export async function askDiane(entry: Entry, profile: Profile | null): Promise<{ entry: Entry; error: string | null }> {
  try {
    const recent = await listEntries(80);
    const said = [entry.text, ...(entry.thread ?? []).filter((t) => t.who === "you").map((t) => t.text)].join(" ");
    const library = searchLocal(said);
    const { reply, asks, signals } = await post("/api/diane", { entry, recent, profile, sky: entry.sky, tz, library });
    const thread = [...(entry.thread ?? []), { who: "diane" as const, text: reply, at: new Date().toISOString() }];
    const patch = { thread, asking: !!asks, reply: entry.reply ?? reply, ...(signals ? { signals } : {}) };
    await updateEntry(entry.id, patch);
    return { entry: { ...entry, ...patch }, error: null };
  } catch (e: any) {
    return { entry, error: e.message as string };
  }
}

// Your answer to her question: saved first, then she answers back.
export async function answer(entry: Entry, text: string, profile: Profile | null) {
  const thread = [...(entry.thread ?? []), { who: "you" as const, text, at: new Date().toISOString() }];
  await updateEntry(entry.id, { thread, asking: false });
  return askDiane({ ...entry, thread, asking: false }, profile);
}

// "Done for now": her question stays in the entry, unanswered, and she stops waiting.
export async function doneForNow(entry: Entry): Promise<Entry> {
  await updateEntry(entry.id, { asking: false });
  return { ...entry, asking: false };
}

// Moving an entry to another date moves its sky with it.
export async function redate(entry: Entry, when: Date, profile: Profile | null): Promise<Entry> {
  const patch = { created_at: when.toISOString(), sky: skyAt(when, profile?.chart) };
  await updateEntry(entry.id, patch);
  return { ...entry, ...patch };
}

export async function readPatterns(entries: Entry[]) {
  return post("/api/patterns", { entries, tz, lang: ui === "es" ? "Spanish" : "English" });
}

// Today's reading of the sky against this person's chart. One per day, kept on this device.
export interface Reading { line: string; more: string; sources: string[]; lang: string }
export async function todaysReading(profile: Profile, entries: Entry[]): Promise<Reading> {
  const day = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, local
  const key = `diane:reading:${profile.chart.utc}:${day}:${ui}`;
  const kept = localStorage.getItem(key);
  if (kept) { const r = JSON.parse(kept); if (r.line) return r; } // an older, one-paragraph reading is fetched again
  const lang = ui; // the reading follows the language chosen for the app
  const sky = skyAt(new Date(), profile.chart);
  const r = (await post("/api/today", { profile, sky, recent: entries.slice(0, 12), tz, lang })) as Omit<Reading, "lang">;
  for (const k of Object.keys(localStorage)) if (k.startsWith("diane:reading:")) localStorage.removeItem(k); // keep only today's
  const out = { ...r, lang };
  localStorage.setItem(key, JSON.stringify(out));
  return out;
}
