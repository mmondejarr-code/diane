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
