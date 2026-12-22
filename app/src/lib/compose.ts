import { addEntry, accessToken, listEntries, updateEntry, type Entry, type Profile } from "./db";
import { skyAt } from "./sky";
import { here, placeName, weatherAt } from "./geo";
import { searchLocal } from "./library";
import { t, ui } from "./i18n";
import type { Pattern } from "./findings";
import { device } from "./device";

export const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function post(path: string, body: unknown) {
  const token = await accessToken();
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(75000) });
  const raw = await r.text();
  let j: any = {}; try { j = JSON.parse(raw); } catch { /* Vercel's own error page, not ours */ }
  // When the platform itself fails, it names the reason in capitals (e.g. FUNCTION_INVOCATION_TIMEOUT): show that.
  if (!r.ok) throw new Error(j.error ?? t(`Diane is resting (${r.status} ${raw.match(/[A-Z]+(?:_[A-Z]+){2,}/)?.[0] ?? ""}).`, `Diane está descansando (${r.status} ${raw.match(/[A-Z]+(?:_[A-Z]+){2,}/)?.[0] ?? ""}).`).replace(" ).", ")."));
  return j;
}

// Save first (the entry must never be lost). Where you were and the weather come after, on their own time.
export function saveEntry(id: string, kind: Entry["kind"], text: string, profile: Profile | null) {
  return addEntry({ id, kind, text, sky: skyAt(new Date(), profile?.chart), place: null, weather: null, thread: [], asking: false });
}
export async function addWhere(id: string): Promise<Partial<Entry> | null> {
  try {
    const loc = await here(); if (!loc) return null;
    const [name, weather] = await Promise.all([placeName(loc.lat, loc.lon), weatherAt(loc.lat, loc.lon)]);
    const patch = { place: { name, ...loc }, weather };
    await updateEntry(id, patch);
    return patch;
  } catch { return null; } // the entry is safe without it
}

export type Patch = (id: string, patch: Partial<Entry>) => void;
type Read = { error: string | null };
const reading = new Map<string, Promise<Read>>();
// Diane's reply on its way to this entry, if there is one: any screen that shows the entry can wait for it.
export const pendingRead = (id: string) => reading.get(id);

const askApi = async (entry: Entry, profile: Profile | null) => {
  const recent = await listEntries(80);
  const said = [entry.text, ...(entry.thread ?? []).filter((t) => t.who === "you").map((t) => t.text)].join(" ");
  return post("/api/diane", { entry, recent, profile, sky: entry.sky, tz, library: searchLocal(said) });
};

// One turn from Diane: a reply, maybe a question, and the entry's signals read from the whole exchange.
export function askDiane(entry: Entry, profile: Profile | null, onPatch: Patch): Promise<Read> {
  const going = reading.get(entry.id); if (going) return going;
  const p = (async () => {
    try {
      const { reply, asks, signals } = await askApi(entry, profile);
      const thread = [...(entry.thread ?? []), { who: "diane" as const, text: reply, at: new Date().toISOString() }];
      const patch = { thread, asking: !!asks, reply: entry.reply ?? reply, ...(signals ? { signals } : {}) };
      await updateEntry(entry.id, patch);
      onPatch(entry.id, patch);
      return { error: null };
    } catch (e: any) { return { error: String(e?.message ?? e) }; }
    finally { reading.delete(entry.id); }
  })();
  reading.set(entry.id, p);
  return p;
}

// Only what the patterns need from an entry, with no new message under it: after an edit, or when the first try failed.
export async function readSignals(entry: Entry, profile: Profile | null, onPatch: Patch): Promise<boolean> {
  try {
    const { signals } = await askApi(entry, profile);
    if (!signals) return true;
    await updateEntry(entry.id, { signals }); onPatch(entry.id, { signals });
    return true;
  } catch { return false; }
}
// On opening the app: a few entries Diane never got to read, quietly. Stops at the first failure; three tries each.
export async function catchUp(entries: Entry[], profile: Profile | null, onPatch: Patch) {
  const tries = device.get<Record<string, number>>("tries", {});
  const todo = entries.filter((e) => !e.signals && !reading.has(e.id) && (tries[e.id] ?? 0) < 3 && Date.now() - +new Date(e.created_at) > 2 * 60e3).slice(0, 3);
  for (const e of todo) {
    const ok = await readSignals(e, profile, onPatch);
    if (!ok) return;
    tries[e.id] = (tries[e.id] ?? 0) + 1; device.set("tries", tries);
  }
}

// Your answer to her question: saved first (this throws if it couldn't be), then she answers back.
export async function answer(entry: Entry, text: string, profile: Profile | null, onPatch: Patch) {
  const thread = [...(entry.thread ?? []), { who: "you" as const, text, at: new Date().toISOString() }];
  await updateEntry(entry.id, { thread, asking: false });
  onPatch(entry.id, { thread, asking: false });
  return askDiane({ ...entry, thread, asking: false }, profile, onPatch);
}

// "Done for now": her question stays in the entry, unanswered, and she stops waiting.
export async function doneForNow(entry: Entry, onPatch: Patch) {
  await updateEntry(entry.id, { asking: false });
  onPatch(entry.id, { asking: false });
}

// Moving an entry to another date moves its sky with it.
export async function redate(entry: Entry, when: Date, profile: Profile | null): Promise<Partial<Entry>> {
  const patch = { created_at: when.toISOString(), sky: skyAt(when, profile?.chart) };
  await updateEntry(entry.id, patch);
  return patch;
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
