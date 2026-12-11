import Anthropic from "@anthropic-ai/sdk";

export const client = new Anthropic();
export const MODEL = "claude-opus-5-5";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

// With Supabase configured, only signed-in users may call the model. Without it (demo), anyone local can.
export const missingKey = () =>
  process.env.ANTHROPIC_API_KEY ? null : json({ error: "No Claude API key is set on the server yet." }, 503);

export async function authorized(req: Request): Promise<boolean> {
  const url = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return true;
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return false;
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
  return r.ok;
}

export interface EntryIn {
  id: string; created_at: string; kind: string; text: string;
  sky?: { phase?: string; moonSign?: string; sunSign?: string; retrograde?: string[] };
  place?: { name?: string } | null; weather?: { tempC?: number; label?: string } | null;
  reply?: string | null;
  thread?: { who: "diane" | "you"; text: string }[];
  signals?: { mood: number; energy: number; themes: string[]; people: string[]; places: string[]; body: string[]; symbols: string[] } | null;
}

const when = (iso: string, tz?: string) =>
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
const SB = () => ({ url: process.env.SUPABASE_URL, anon: process.env.SUPABASE_ANON_KEY, svc: process.env.SUPABASE_SERVICE_ROLE_KEY });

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
export async function admin(path: string, init: RequestInit = {}) {
  const { url, svc } = SB();
  if (!url || !svc) throw new Error("The library isn't set up on the server yet.");
  const r = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: svc, authorization: `Bearer ${svc}`, "content-type": "application/json", prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`Database said no (${r.status}).`);
  return r.status === 204 ? null : r.json();
}

export interface Passage { title: string; author?: string | null; page?: number | null; text: string }

// Keyword search: the longer words of the entry, any of them, best-matching passages first.
export async function searchLibrary(q: string, n = 4): Promise<Passage[]> {
  const { url, svc } = SB();
  if (!url || !svc) return [];
  const words = [...new Set(q.toLowerCase().match(/\p{L}{5,}/gu) ?? [])].slice(0, 14);
  if (!words.length) return [];
  try { return (await admin("rpc/search_library", { method: "POST", body: JSON.stringify({ q: words.join(" or "), n }) })) as Passage[]; }
  catch { return []; }
}
