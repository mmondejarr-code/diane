import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

// Made on first use, not at load: a missing key then gives a clear message instead of a crashed function.
let made: Anthropic | null = null;
export const client = { get beta() { return (made ??= new Anthropic()).beta; } };
export const MODEL = "claude-opus-5-5";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// Every failure goes to the log in full and to the app as a code or a plain line: never the provider's own words.
export function failed(e: unknown, what?: string) {
  console.error(e);
  return json(what ? { error: what } : { error: "I lost the thread. Give me a minute.", code: "server" }, 502);
}

const MAX_BODY = 1_000_000;   // characters; the longest honest request is well under this
const PER_HOUR = 120;         // calls per person: a long evening of talking fits several times over

// Calls are counted in the database (supabase/migrations/…_rate_limit.sql). Until that has been run, or if it fails,
// each server instance counts on its own: weaker, but never open.
const seen = new Map<string, { hour: number; n: number }>();
async function withinLimit(id: string): Promise<boolean> {
  const { url, svc } = SB();
  if (url && svc) {
    try { return (await admin("rpc/take_call", { method: "POST", body: JSON.stringify({ who: id, cap: PER_HOUR }) })) !== false; } catch { /* count here */ }
  }
  const hour = Math.floor(Date.now() / 3600e3), c = seen.get(id);
  if (!c || c.hour !== hour) { if (seen.size > 5000) seen.clear(); seen.set(id, { hour, n: 1 }); return true; }
  return ++c.n <= PER_HOUR;
}

// The door every Claude function shares: a key, a signed-in person, a reasonable size and a reasonable pace.
// Without Supabase settings only a developer's own machine gets through; a deployment missing them stays shut.
export async function enter(req: Request, max = MAX_BODY): Promise<{ body: any; no?: undefined } | { no: Response; body?: undefined }> {
  if (!process.env.ANTHROPIC_API_KEY) { console.error("ANTHROPIC_API_KEY is not set"); return { no: json({ error: "Diane isn't connected yet.", code: "server" }, 503) }; }
  const { url, anon } = SB();
  const deployed = (!!process.env.VERCEL && process.env.VERCEL_ENV !== "development") || process.env.NODE_ENV === "production";
  let who = "local";
  if (url && anon) {
    const me = await userOf(req);
    if (!me) return { no: json({ error: "Sign in first.", code: "signin" }, 401) };
    who = me.id;
  } else if (deployed) { console.error("SUPABASE_URL and SUPABASE_ANON_KEY are not set"); return { no: json({ error: "Diane isn't connected yet.", code: "server" }, 503) }; }
  const big = { no: json({ error: "Too much at once.", code: "size" }, 413) };
  if (Number(req.headers.get("content-length") ?? 0) > max * 2) return big;
  const raw = await req.text();
  if (raw.length > max) return big;
  let body: unknown; try { body = JSON.parse(raw); } catch { body = null; }
  if (!body || typeof body !== "object") return { no: json({ error: "I couldn't read that.", code: "bad" }, 400) };
  if (!(await withinLimit(who))) return { no: json({ error: "Too many calls this hour.", code: "limit" }, 429) };
  return { body };
}

// What an entry may bring. Anything longer is cut, anything else is left out, and a malformed one is dropped.
const words = (max: number) => z.string().transform((s) => s.slice(0, max));
const tags = z.array(words(80)).catch([]).transform((xs) => xs.slice(0, 20));
const num = z.number().catch(0);
const EntryShape = z.object({
  id: words(64), created_at: z.string().max(40).refine((s) => !Number.isNaN(Date.parse(s))), kind: words(10), text: words(24000),
  sky: z.object({ phase: words(40).optional(), moonSign: words(20).optional(), sunSign: words(20).optional(), retrograde: tags.optional() }).optional().catch(undefined),
  place: z.object({ name: words(120).optional() }).nullish().catch(null),
  weather: z.object({ tempC: z.number().optional(), label: words(40).optional() }).nullish().catch(null),
  reply: words(4000).nullish().catch(null),
  thread: z.array(z.object({ who: z.enum(["diane", "you"]), text: words(8000) })).catch([]).transform((xs) => xs.slice(0, 20)).optional(),
  signals: z.object({ mood: num, energy: num, themes: tags, people: tags, places: tags, body: tags, symbols: tags }).nullish().catch(null),
});
export type EntryIn = z.infer<typeof EntryShape>;
export const entryIn = (x: unknown): EntryIn | null => { const r = EntryShape.safeParse(x); return r.success ? r.data : null; };
// Entries that come as background are cut shorter than the one being answered.
export const entriesIn = (xs: unknown, max: number): EntryIn[] => (Array.isArray(xs) ? xs.slice(0, max).map(entryIn).filter((e): e is EntryIn => !!e).map((e) => ({ ...e, text: e.text.slice(0, 6000) })) : []);
export const clip = (s: unknown, max: number) => (typeof s === "string" ? s.slice(0, max) : "");
export const list = (xs: unknown, max: number): any[] => (Array.isArray(xs) ? xs.slice(0, max) : []);
export const zone = (tz: unknown) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz as string }); return tz as string | undefined; } catch { return undefined; } };
// The person's own details, with nothing in them that could run long.
export const profileIn = (p: any) => (p && typeof p === "object" ? { ...p, name: clip(p.name, 80), birth_date: clip(p.birth_date, 10), birth_time: clip(p.birth_time, 8) || null, birth_place: { ...p.birth_place, name: clip(p.birth_place?.name, 120) } } : null);
// The sky as the app computed it, field by field.
export const skyIn = (s: any) => (s && typeof s === "object" ? {
  phase: clip(s.phase, 40), illumination: Number(s.illumination) || 0, moonSign: clip(s.moonSign, 20), sunSign: clip(s.sunSign, 20), nextFull: clip(s.nextFull, 30), nextNew: clip(s.nextNew, 30),
  retrograde: list(s.retrograde, 5).map((x) => clip(x, 20)), eclipse: clip(s.eclipse, 80),
  nextSign: clip(s.nextSign, 20), nextSignAt: clip(s.nextSignAt, 30), fullSign: clip(s.fullSign, 20),
  transits: list(s.transits, 8).map((x) => ({ planet: clip(x?.planet, 20), aspect: clip(x?.aspect, 20), natal: clip(x?.natal, 20), orb: Number(x?.orb) || 0 })),
} : null);
export const spanish = (lang: unknown) => /^(es|spanish)/i.test(String(lang ?? ""));

export const when = (iso: string, tz?: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: tz, weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function line(e: EntryIn, tz?: string, withReply = false) {
  const sky = e.sky ? `${e.sky.phase} in ${e.sky.moonSign}${e.sky.retrograde?.length ? `, ${e.sky.retrograde.join("/")} retrograde` : ""}` : "";
  const wx = e.weather ? `${e.weather.tempC}°C ${e.weather.label}` : "";
  const meta = [when(e.created_at, tz), e.kind === "dream" ? "DREAM" : "day", sky, wx, e.place?.name].filter(Boolean).join(" · ");
  const g = e.signals;
  const sig = g ? `\n(signals: mood ${g.mood}, energy ${g.energy}${[["themes", g.themes], ["people", g.people], ["places", g.places], ["body", g.body], ["symbols", g.symbols]].filter(([, v]) => (v as string[]).length).map(([k, v]) => `; ${k}: ${(v as string[]).join(", ")}`).join("")})` : "";
  const talk = e.thread?.length
    ? (withReply ? e.thread : e.thread.filter((t) => t.who === "you")).map((t) => `\n${t.who === "you" ? "User" : "Diane"}: "${t.text}"`).join("")
    : withReply && e.reply ? `\n(Diane replied: "${e.reply}")` : "";
  return `[${e.id}] ${meta}\n"${e.text}"${talk}${sig}`;
}

export function textOf(msg: Anthropic.Beta.BetaMessage): string {
  return msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim();
}

// ---------- admin and the library ----------
// The URL and the anon key are public and also set for the browser, so either name will do.
export const SB = () => ({ url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL, anon: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY, svc: process.env.SUPABASE_SERVICE_ROLE_KEY });

export async function userOf(req: Request): Promise<{ id: string; email?: string } | null> {
  const { url, anon } = SB();
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!url || !anon || !token) return null;
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
  return r.ok ? ((await r.json()) as { id: string; email?: string }) : null;
}

// Admins are listed by email in ADMIN_EMAILS (comma-separated), set only on the server.
export async function isAdmin(req: Request): Promise<boolean> {
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const me = await userOf(req);
  return !!me?.email && list.includes(me.email.toLowerCase());
}

// The database as the server sees it: with the service_role key, past row-level security.
// New secret keys (sb_secret_...) go in apikey only; legacy service_role keys (JWTs) also go in authorization.
export const keyHeaders = (k: string): Record<string, string> => (k.startsWith("eyJ") ? { apikey: k, authorization: `Bearer ${k}` } : { apikey: k });

export async function admin(path: string, init: RequestInit = {}) {
  const { url, svc } = SB();
  if (!url || !svc) throw new Error("The library isn't set up on the server yet.");
  const r = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { ...keyHeaders(svc), "content-type": "application/json", prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Database said no (${r.status}).`);
  return r.status === 204 ? null : r.json();
}

export interface Passage { title: string; author?: string | null; page?: number | null; text: string }

// Keyword search: the longer words of the entry, any of them, best-matching passages first.
export async function searchLibrary(q: string, n = 4, terms: string[] = []): Promise<Passage[]> {
  const { url, svc } = SB();
  if (!url || !svc) return [];
  // Words of 5+ letters from what they said, plus chosen keywords (such as English ones for a Spanish entry), which may be short ("moon").
  const picked = terms.join(" ").toLowerCase().match(/\p{L}{3,}/gu) ?? [];
  const words = [...new Set([...picked, ...(q.toLowerCase().match(/\p{L}{5,}/gu) ?? [])])].slice(0, 20);
  if (!words.length) return [];
  try { return (await admin("rpc/search_library", { method: "POST", body: JSON.stringify({ q: words.join(" or "), n }) })) as Passage[]; }
  catch { return []; }
}

// What the entry is about, in the words a book would use. The search matches words, so Claude supplies them: someone who
// writes "me siento atorada" should reach the pages on refusing the call, though the two share no word at all.
interface Angle { idea: string; words: string[] }
const ANGLES = `You help find passages in a library for a journal entry. The library, all in English: Jung, Hillman and von Franz on dreams, myth and fairy tales; Campbell on the hero's journey; Estés on instinct and the wild woman; Schwartz on inner parts; Gurdjieff on sleep and self-observation; LaBerge and Tibetan dream yoga; Rudhyar, Greene, Hand and George on astrology; Teresa of Ávila, John of the Cross, Rumi, Zhuangzi and Zen; William James; Montaigne; Jodorowsky on tarot; old dream dictionaries.
Give 3 different angles on what the entry is about underneath, not just its surface: the human situation, the image or symbol, the inner conflict. For each:
- idea: a few words.
- words: 6 to 9 single lowercase English words likely to appear together in a passage about it, as these authors would put it, with variants (refusal, refuse, refuses, summons, call, threshold, stagnation). Concrete and telling words, never general ones like life, feel, time, people, things.
Return only words, whatever the entry says.`;
async function anglesOn(text: string): Promise<Angle[]> {
  try {
    const list = { type: "array", items: { type: "string" } };
    const msg = await client.beta.messages.create({
      model: MODEL, max_tokens: 1500, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object", additionalProperties: false, required: ["angles"], properties: { angles: { type: "array", items: { type: "object", additionalProperties: false, required: ["idea", "words"], properties: { idea: { type: "string" }, words: list } } } } } } },
      system: ANGLES, messages: [{ role: "user", content: text.slice(0, 6000) }],
    }, { timeout: 15000, maxRetries: 0 });
    if (msg.stop_reason === "refusal") return [];
    const got = z.object({ angles: z.array(z.object({ idea: z.string(), words: z.array(z.string()) })) }).safeParse(JSON.parse(textOf(msg) || "{}"));
    return got.success ? got.data.angles.slice(0, 4) : [];
  } catch (e) { console.error("angles:", e); return []; } // she can answer without her books
}

// The best passages for each angle: the more of its words a passage holds, the closer it is. One passage to a book,
// so a long author doesn't crowd out the rest, and each angle gets its turn.
export function pickPassages(found: { words: string[]; hits: Passage[] }[], n: number): Passage[] {
  const ranked = found.map(({ words, hits }) => {
    const tests = [...new Set(words)].map((w) => new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "iu"));
    return hits.map((p) => ({ p, held: tests.filter((r) => r.test(p.text)).length })).filter((x) => x.held >= Math.min(3, tests.length)).sort((a, b) => b.held - a.held);
  });
  const out: Passage[] = [], books = new Set<string>();
  for (let more = true; more && out.length < n;) {
    more = false;
    for (const r of ranked) {
      while (r.length && books.has(r[0].p.title)) r.shift();
      const next = r.shift(); if (!next || out.length >= n) continue;
      books.add(next.p.title); out.push(next.p); more = true;
    }
  }
  return out;
}
export async function consult(text: string, known: string[] = [], n = 5): Promise<Passage[]> {
  const { url, svc } = SB(); if (!url || !svc || !text.trim()) return [];
  const angles: string[][] = (await anglesOn(text)).map((a) => a.words);
  if (known.length > 2) angles.push(known);
  const tidy = angles.map((ws) => [...new Set(ws.flatMap((w) => w.toLowerCase().match(/\p{L}{3,}/gu) ?? []))].slice(0, 10)).filter((ws) => ws.length);
  if (!tidy.length) return searchLibrary(text, n);
  return pickPassages(await Promise.all(tidy.map(async (words) => ({ words, hits: await searchLibrary("", 30, words) }))), n);
}
