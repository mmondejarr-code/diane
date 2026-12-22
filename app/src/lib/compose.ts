import { addEntry, accessToken, listEntries, updateEntry, type Entry, type Profile } from "./db";
import { skyAt } from "./sky";
import { here, placeName, weatherAt } from "./geo";
import { searchLocal } from "./library";
import { t, ui } from "./i18n";
import type { Pattern } from "./findings";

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

// ---------- patterns ----------
// The app counts (findings.ts); Claude only names and reads. Readings are kept on this device and asked for again
// only for patterns that are new or have grown by a fifth, so opening Patterns is free most of the time.
export interface Card { n: number; holds: string; echo: string; echoIds: string[]; invitation: string }
export interface Named { id: string; title: string; key: string; reading: string; plant: string; question: string; card: Card | null; count?: number }
const NAMED = () => `diane:patterns:${ui}`;
export function namedPatterns(): Record<string, Named> { try { return JSON.parse(localStorage.getItem(NAMED()) ?? "{}"); } catch { return {}; } }
export function needsReading(found: Pattern[], named = namedPatterns()) {
  return found.filter((p) => { const n = named[p.id]; return !n || !n.count || p.count >= n.count * 1.2 + 1; });
}
export async function readPatterns(found: Pattern[], entries: Entry[]): Promise<Record<string, Named>> {
  const named = namedPatterns(), todo = needsReading(found, named);
  if (!todo.length) return named;
  const ids = new Set(todo.flatMap((p) => p.evidence.slice(0, 8)));
  const r = await post("/api/patterns", { patterns: todo, entries: entries.filter((e) => ids.has(e.id)), tz, lang: ui === "es" ? "Spanish" : "English" });
  for (const n of r.patterns as Named[]) named[n.id] = { ...n, count: todo.find((p) => p.id === n.id)?.count };
  localStorage.setItem(NAMED(), JSON.stringify(named));
  return named;
}

// Asking Diane about one pattern. The conversation is kept with the pattern, on this device.
export interface Asked { who: "you" | "diane"; text: string }
const ASKED = (id: string) => `diane:ask:${id}`;
export const askedAbout = (id: string): Asked[] => { try { return JSON.parse(localStorage.getItem(ASKED(id)) ?? "[]"); } catch { return []; } };
export async function askAbout(p: Pattern, n: Named | undefined, entries: Entry[], question: string): Promise<Asked[]> {
  const before = askedAbout(p.id);
  const ids = new Set(p.evidence.slice(0, 24));
  const r = await post("/api/ask", {
    pattern: { id: p.id, kind: p.kind, shown: p.shown, count: p.count, pool: p.pool, findings: p.findings.map((f) => ({ text: f.text, strength: f.strength })), title: n?.title, reading: n?.reading },
    entries: entries.filter((e) => ids.has(e.id)), talk: before, question, tz, lang: ui === "es" ? "Spanish" : "English",
  });
  const after = [...before, { who: "you" as const, text: question }, { who: "diane" as const, text: r.answer as string }];
  localStorage.setItem(ASKED(p.id), JSON.stringify(after));
  return after;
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

// ---------- Diane's own words: a sentence for each past moon, and a note now and then ----------
const MOONS = () => `diane:moons:${ui}`;
export const moonLines = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(MOONS()) ?? "{}"); } catch { return {}; } };
// A finished moon never changes, so its sentence is written once and kept on this device.
export async function writeMoonLines(chapters: { key: string; title: string; entries: Entry[] }[]) {
  const have = moonLines(), todo = chapters.filter((c) => !have[c.key] && c.entries.length >= 2).slice(0, 8);
  if (!todo.length) return have;
  const r = await post("/api/notes", { task: "moons", moons: todo, tz, lang: ui === "es" ? "Spanish" : "English" });
  for (const m of r.moons as { key: string; line: string }[]) have[m.key] = m.line;
  localStorage.setItem(MOONS(), JSON.stringify(have));
  return have;
}

// A note on Today, at most every three days and only after a few new entries. She may have nothing to say.
interface Kept { at: number; note: string; seen: number; gone?: boolean }
const NOTE = () => `diane:note:${ui}`;
const kept = (): Kept | null => { try { return JSON.parse(localStorage.getItem(NOTE()) ?? "null"); } catch { return null; } };
export function currentNote(): string | null { const k = kept(); return k && !k.gone && k.note && Date.now() - k.at < 3 * 864e5 ? k.note : null; }
export function dismissNote() { const k = kept(); if (k) localStorage.setItem(NOTE(), JSON.stringify({ ...k, gone: true })); }
export async function maybeNote(entries: Entry[], findings: string[], name: string): Promise<string | null> {
  const k = kept();
  if (entries.length < 5) return null;
  if (k && (Date.now() - k.at < 3 * 864e5 || entries.length - k.seen < 3)) return currentNote();
  const r = await post("/api/notes", { task: "note", entries: entries.slice(0, 40), findings, last: k?.note, name, tz, lang: ui === "es" ? "Spanish" : "English" });
  localStorage.setItem(NOTE(), JSON.stringify({ at: Date.now(), note: r.note ?? "", seen: entries.length }));
  return r.note || null;
}
