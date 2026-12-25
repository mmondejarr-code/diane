import { addEntry, accessToken, listEntries, updateEntry, type Entry, type Profile } from "./db";
import { lunarCycle, moonSignAt, nextIngress, skyAt, turnsFrom } from "./sky";
import { here, placeName, weatherAt } from "./geo";
import { searchLocal } from "./library";
import { t, ui } from "./i18n";
import type { Pattern } from "./findings";
import { device } from "./device";
import { pageData } from "./pictures";

export const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

// Why a call didn't work, in her words. The technical reason stays in the server's log.
const TROUBLE: Record<string, () => string> = {
  signin: () => t("Your session ended. Sign in again.", "Tu sesión terminó. Vuelve a entrar."),
  limit: () => t("We've talked a lot this hour. Let me rest a little.", "Ya platicamos mucho en esta hora. Déjame descansar un rato."),
  size: () => t("That's too much at once, even for me.", "Es demasiado de una sola vez, hasta para mí."),
};
const lost = (j: any) => new Error(TROUBLE[j.code]?.() ?? (j.code ? null : j.error) ?? t("I lost the thread. Give me a minute.", "Se me fue el hilo. Dame un minuto."));
const unheard = () => new Error(t("I can't hear you from here. Check the connection.", "No te escucho desde aquí. Revisa la conexión."));
async function call(path: string, body: unknown): Promise<Response> {
  const token = await accessToken();
  try { return await fetch(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(75000) }); }
  catch { throw unheard(); }
}
export async function post(path: string, body: unknown) {
  const r = await call(path, body);
  const j: any = await r.json().catch(() => ({})); // the platform's own error pages aren't JSON
  if (!r.ok) throw lost(j);
  return j;
}
// The same, for an answer that arrives as it is written: a line for each stretch of it, and a last one with everything.
async function postLive(path: string, body: object, onText: (text: string) => void) {
  const r = await call(path, { ...body, stream: true });
  if (!r.ok || !r.body || !r.headers.get("content-type")?.includes("ndjson")) { const j: any = await r.json().catch(() => ({})); if (!r.ok) throw lost(j); return j; }
  const from = r.body.getReader(), dec = new TextDecoder();
  for (let rest = ""; ;) {
    const { done, value } = await from.read().catch(() => { throw unheard(); });
    const lines = (rest + dec.decode(value, { stream: !done })).split("\n");
    rest = lines.pop()!;
    for (const l of lines) {
      const j = JSON.parse(l);
      if (j.done) return j.done;
      if (j.error) throw lost(j);
      onText(j.text);
    }
    if (done) throw lost({}); // it stopped before the end
  }
}

// The same request made twice while the first is still on its way is one request.
const going = new Map<string, Promise<any>>();
function once<T>(key: string, run: () => Promise<T>): Promise<T> {
  const now = going.get(key); if (now) return now;
  const p = run().finally(() => going.delete(key));
  going.set(key, p); return p;
}

// Only what Diane reads leaves the device: no coordinates, no full sky tables.
const slim = (e: Entry) => ({
  id: e.id, created_at: e.created_at, kind: e.kind, text: e.text, reply: e.reply, thread: e.thread, signals: e.signals,
  sky: { phase: e.sky.phase, moonSign: e.sky.moonSign, sunSign: e.sky.sunSign, retrograde: e.sky.retrograde },
  place: e.place?.name ? { name: e.place.name } : null, weather: e.weather ? { tempC: e.weather.tempC, label: e.weather.label } : null,
});
const lang = () => (ui === "es" ? "Spanish" : "English");

// Save first (the entry must never be lost). Where you were and the weather come after, on their own time.
export function saveEntry(id: string, kind: Entry["kind"], text: string, profile: Profile | null, when?: Date) {
  return addEntry({ id, kind, text, ...(when ? { created_at: when.toISOString() } : {}), sky: skyAt(when ?? new Date(), profile?.chart), place: null, weather: null, thread: [], asking: false });
}
// The words on a photographed diary page, and the day it says it was written ("" if it doesn't).
export const readPage = async (file: File): Promise<{ text: string; date: string }> => post("/api/page", { image: await pageData(file), today: new Date().toLocaleDateString("en-CA") });

// Whether to note the place and the weather: yes, no, or not asked yet.
export const placeChoice = () => device.get<boolean | null>("place", null);
export const setPlaceChoice = (on: boolean) => device.set("place", on);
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

// Her words while she is still writing them, by entry. Thread shows them until the finished reply takes their place.
const writing = new Map<string, string>(), watching = new Set<() => void>();
export const writingFor = (id: string) => writing.get(id) ?? "";
export const watchWriting = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };
const hear = (id: string, text: string) => { if (text) writing.set(id, text); else writing.delete(id); watching.forEach((f) => f()); };

// The journal as the app already has it, newest first, so she doesn't wait for the database to send it again.
let journal: Entry[] = [];
export const setJournal = (entries: Entry[]) => { journal = entries; };
// What she looked for in her library for an entry, kept while the app is open: the rest of that conversation uses it too.
const looked = new Map<string, string[][]>();

const askApi = async (entry: Entry, profile: Profile | null, onText?: (text: string) => void) => {
  const recent = journal.length ? journal : await listEntries(80);
  const said = [entry.text, ...(entry.thread ?? []).filter((t) => t.who === "you").map((t) => t.text)].join(" ");
  const body = { entry: slim(entry), recent: recent.slice(0, 60).map(slim), profile, sky: entry.sky, tz, lang: lang(), lucid: entry.kind === "dream" && !!device.get<unknown>("lucid", null), library: searchLocal(said), angles: entry.thread?.length ? looked.get(entry.id) : undefined };
  const r = await (onText ? postLive("/api/diane", body, onText) : post("/api/diane", body));
  if (r.angles?.length) looked.set(entry.id, r.angles);
  return r;
};

// One turn from Diane: a reply, maybe a question, and the entry's signals read from the whole exchange.
export function askDiane(entry: Entry, profile: Profile | null, onPatch: Patch): Promise<Read> {
  const going = reading.get(entry.id); if (going) return going;
  hear(entry.id, "");
  const p = (async () => {
    try {
      const { reply, asks, signals } = await askApi(entry, profile, (text) => hear(entry.id, text));
      const thread = [...(entry.thread ?? []), { who: "diane" as const, text: reply, at: new Date().toISOString() }];
      const patch = { thread, asking: !!asks, reply: entry.reply ?? reply, ...(signals ? { signals } : {}) };
      await updateEntry(entry.id, patch);
      onPatch(entry.id, patch);
      return { error: null };
    } catch (e: any) { hear(entry.id, ""); return { error: String(e?.message ?? e) }; }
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
// Everything kept here remembers which entries it was written from (`ids`), so changing or deleting one takes it along.
export interface Card { n: number; holds: string; echo: string; echoIds: string[]; invitation: string }
export interface Named { id: string; title: string; key: string; reading: string; plant: string; question: string; card: Card | null; count?: number; ids?: string[] }
const NAMED = () => `patterns:${ui}`;
export const namedPatterns = () => device.get<Record<string, Named>>(NAMED(), {});
export function needsReading(found: Pattern[], named = namedPatterns()) {
  return found.filter((p) => { const n = named[p.id]; return !n || !n.count || p.count >= n.count * 1.2 + 1; });
}
// Three patterns to a request, three requests at a time, each shown as it arrives: one long request would run out of time.
export function readPatterns(found: Pattern[], entries: Entry[], onSome: (named: Record<string, Named>) => void) {
  return once("patterns", async () => {
    const todo = needsReading(found), batches: Pattern[][] = [];
    for (let i = 0; i < todo.length; i += 3) batches.push(todo.slice(i, i + 3));
    let trouble: unknown = null;
    const work = async () => {
      for (let b = batches.shift(); b && !trouble; b = batches.shift()) {
        const batch = b, ids = new Set(batch.flatMap((p) => p.evidence.slice(0, 8)));
        try {
          const patterns = batch.map((p) => ({ ...p, evidence: p.evidence.slice(0, 8) }));
          const r = await post("/api/patterns", { patterns, entries: entries.filter((e) => ids.has(e.id)).map(slim), tz, lang: lang() });
          const named = namedPatterns();
          for (const n of r.patterns as Named[]) { const p = patterns.find((x) => x.id === n.id); named[n.id] = { ...n, count: p?.count, ids: p?.evidence }; }
          device.set(NAMED(), named); onSome(named);
        } catch (e) { trouble = e; }
      }
    };
    await Promise.all([work(), work(), work()]);
    if (trouble) throw trouble;
  });
}

// Asking Diane about one pattern. The conversation is kept with the pattern, on this device.
export interface Asked { who: "you" | "diane"; text: string }
interface Talk { talk: Asked[]; ids: string[] }
const talkOf = (id: string): Talk => { const k = device.get<Talk | Asked[]>("ask:" + id, []); return Array.isArray(k) ? { talk: k, ids: [] } : k; };
export const askedAbout = (id: string): Asked[] => talkOf(id).talk;
export function askAbout(p: Pattern, n: Named | undefined, entries: Entry[], question: string): Promise<Asked[]> {
  return once("ask:" + p.id, async () => {
    const before = talkOf(p.id), ids = p.evidence.slice(0, 24), inIt = new Set(ids);
    const r = await post("/api/ask", {
      pattern: { id: p.id, kind: p.kind, shown: p.shown, count: p.count, pool: p.pool, findings: p.findings.map((f) => ({ text: f.text, strength: f.strength })), title: n?.title, reading: n?.reading },
      entries: entries.filter((e) => inIt.has(e.id)).map(slim), talk: before.talk.slice(-10), question, tz, lang: lang(),
    });
    const talk = [...before.talk, { who: "you" as const, text: question }, { who: "diane" as const, text: r.answer as string }];
    device.set("ask:" + p.id, { talk, ids: [...new Set([...before.ids, ...ids])] });
    return talk;
  });
}

// The Moon's next change of sign, and the sign the coming full moon falls in, so the day's reading doesn't stop at this morning.
function moonAhead() { const n = nextIngress(); return { nextSign: n.sign, nextSignAt: n.at.toISOString(), fullSign: moonSignAt(turnsFrom(new Date()).full) }; }

// Today's reading of the sky against this person's chart. One per day, kept on this device.
export interface Reading { line: string; more: string; sources: string[] }
export async function todaysReading(profile: Profile, entries: Entry[]): Promise<Reading> {
  const key = `reading:${profile.chart.utc}:${new Date().toLocaleDateString("en-CA")}:${ui}`; // YYYY-MM-DD, local
  const kept = device.get<Reading | null>(key, null);
  if (kept?.line) return kept;
  return once(key, async () => {
    const recent = entries.slice(0, 12);
    const r = (await post("/api/today", { profile, sky: { ...skyAt(new Date(), profile.chart), ...moonAhead() }, recent: recent.map(slim), tz, lang: lang() })) as Reading;
    device.keys().filter((k) => k.startsWith("reading:")).forEach((k) => device.del(k)); // keep only today's
    device.set(key, { ...r, ids: recent.map((e) => e.id) });
    return r;
  });
}

// ---------- Diane's own words: a sentence for each past moon, and a note now and then ----------
const MOONS = () => `moons:${ui}`;
export const moonLines = () => device.get<Record<string, string>>(MOONS(), {});
// A finished moon rarely changes, so its sentence is written once and kept on this device.
export function writeMoonLines(chapters: { key: string; title: string; entries: Entry[] }[]) {
  return once(MOONS(), async () => {
    const have = moonLines(), todo = chapters.filter((c) => !have[c.key] && c.entries.length >= 2).slice(0, 8);
    if (!todo.length) return have;
    const r = await post("/api/notes", { task: "moons", moons: todo.map((c) => ({ ...c, entries: c.entries.slice(0, 20).map(slim) })), tz, lang: lang() });
    const now = moonLines();
    for (const m of r.moons as { key: string; line: string }[]) now[m.key] = m.line;
    device.set(MOONS(), now);
    return now;
  });
}

// A note on Today, at most every three days and only after a few new entries. She may have nothing to say.
interface Kept { at: number; note: string; seen: string | number; gone?: boolean; ids?: string[] }
const NOTE = () => `note:${ui}`;
const kept = () => device.get<Kept | null>(NOTE(), null);
export function currentNote(): string | null { const k = kept(); return k && !k.gone && k.note && Date.now() - k.at < 3 * 864e5 ? k.note : null; }
export function dismissNote() { const k = kept(); if (k) device.set(NOTE(), { ...k, gone: true }); }
// `seen` is when the newest entry she had read was written: counting what came after works however long the journal gets.
export function wantsNote(entries: Entry[]) {
  const k = kept();
  if (entries.length < 5) return false;
  if (!k) return true;
  const seen = typeof k.seen === "string" ? k.seen : new Date(k.at).toISOString();
  return Date.now() - k.at >= 3 * 864e5 && entries.filter((e) => e.created_at > seen).length >= 3;
}
export function maybeNote(entries: Entry[], findings: () => Promise<string[]>, name: string): Promise<string | null> {
  if (!wantsNote(entries)) return Promise.resolve(currentNote());
  return once(NOTE(), async () => {
    const some = entries.slice(0, 40);
    const r = await post("/api/notes", { task: "note", entries: some.map(slim), findings: await findings(), last: kept()?.note, name, tz, lang: lang() });
    device.set(NOTE(), { at: Date.now(), note: r.note ?? "", seen: entries[0].created_at, ids: some.map((e) => e.id) });
    return (r.note as string) || null;
  });
}

// An entry was deleted or rewritten: whatever Diane wrote from it on this device goes too, in every language.
export function forgetFrom(id: string, ...dates: string[]) {
  const moons = new Set(dates.map((d) => lunarCycle(new Date(d)).start.toISOString()));
  device.del("draft:answer:" + id);
  for (const k of device.keys()) {
    if (k.startsWith("patterns:")) {
      const named = device.get<Record<string, Named>>(k, {});
      device.set(k, Object.fromEntries(Object.entries(named).filter(([, n]) => n.ids && !n.ids.includes(id))));
    } else if (k.startsWith("moons:")) {
      const lines = device.get<Record<string, string>>(k, {});
      device.set(k, Object.fromEntries(Object.entries(lines).filter(([m]) => !moons.has(m))));
    } else if (k.startsWith("ask:")) {
      const w = device.get<Talk | Asked[]>(k, []); if (Array.isArray(w) || w.ids.includes(id)) device.del(k);
    } else if (k.startsWith("reading:")) {
      const w = device.get<{ ids?: string[] }>(k, {}); if (!w.ids || w.ids.includes(id)) device.del(k);
    } else if (k.startsWith("note:")) {
      const w = device.get<Kept | null>(k, null); if (w && (!w.ids || w.ids.includes(id))) device.set(k, { ...w, note: "", gone: true });
    }
  }
}
