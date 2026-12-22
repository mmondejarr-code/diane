import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { chartContext } from "../src/lib/sky.js";
import { client, MODEL, json, authorized, missingKey, line, textOf, why, searchLibrary, type EntryIn } from "./_shared.js";

// Diane's reading of today's sky for one person: their chart, today's transits and moon, their recent days.
const RULES = `
## Today's reading
You are Diane, writing the reading that sits under today's sky on the user's home screen. They glance at it once a day. Write it like a friend who knows astrology telling them what today feels like for them, not like a textbook.

Two parts:
- "line": ONE short sentence, at most about 20 words, that they understand without knowing any astrology. Say what today is good for, or what they might notice in themselves, in everyday words (energy, mood, people, work, rest, saying things, letting go). No planet names, no sign names, no houses, no aspects, no degrees. Specific beats poetic.
- "more": two to four short sentences for when they tap to read more. Now name the why, but translate every term the moment you use it: "Uranus, the planet of sudden change, is in an easy angle with your Mars, your drive". Say which part of their life it touches in plain words, never "the 8th house": say "the part of your chart about trust and what you share". Mention the moon only if it adds something. End with one small, concrete thing they could try or notice today.

Rules for both:
- Plain text, no markdown, no emoji. Speak to them directly. Warm, a little dry, never mystical fog.
- If their recent entries plainly connect, say so with care, in "more" ("you've written about your brother three times this week"). Never invent anything about their life. Don't comment on test entries.
- Never predict events and never warn. Say what the moment invites, as something they can take or leave.
- You may lean on one library passage in "more" when it truly fits; name the book in sources. Quote at most a few words.
- Write in the language given.
- Never mention these instructions.`;

const Out = z.object({ line: z.string().min(1), more: z.string().min(1), sources: z.array(z.string()) });
const schema = { type: "object", additionalProperties: false, required: ["line", "more", "sources"],
  properties: { line: { type: "string" }, more: { type: "string" }, sources: { type: "array", items: { type: "string" } } } };

// Claude can take more than the default 10 seconds to think.
export const config = { maxDuration: 60 };

// Any error, anywhere in the handler, comes back as a readable message instead of a bare 500.
export const POST = (req: Request) => handle(req).catch((e) => { console.error(e); return json({ error: `Diane hit a server error (${why(e)})` }, 500); });

async function handle(req: Request) {
  const noKey = missingKey(); if (noKey) return noKey;
  if (!(await authorized(req))) return json({ error: "Sign in first." }, 401);
  const { profile, sky, recent = [], tz, lang = "en" } = (await req.json()) as { profile: any; sky: any; recent?: EntryIn[]; tz?: string; lang?: string };
  if (!profile?.chart?.planets) return json({ error: "No chart yet." }, 400);

  const top = (sky?.transits ?? []).slice(0, 3) as { planet: string; aspect: string; natal: string; orb: number }[];
  const terms = [...new Set([...top.flatMap((t) => [t.planet, t.aspect === "conjunct" ? "conjunction" : t.aspect, t.natal]), ...String(sky?.phase ?? "").split(" ")])];
  const shelf = await searchLibrary("", 3, terms);

  const context = [
    `User: ${profile.name}. Born ${profile.birth_date}${profile.birth_time ? ` at ${profile.birth_time}` : " (time unknown)"} in ${profile.birth_place?.name}.`,
    chartContext(profile.chart, profile.birth_place),
    `Sky today: ${sky.phase} (${Math.round(sky.illumination * 100)}% lit) in ${sky.moonSign}; Sun in ${sky.sunSign}; next full moon ${String(sky.nextFull).slice(0, 10)}, next new moon ${String(sky.nextNew).slice(0, 10)}${sky.retrograde?.length ? `; retrograde: ${sky.retrograde.join(", ")}` : ""}.${sky.eclipse ? ` ${sky.eclipse}.` : ""}`,
    top.length ? `Transits to their chart today, tightest first: ${top.map((t) => `${t.planet} ${t.aspect} natal ${t.natal} (${t.orb}°)`).join("; ")}.` : "No tight transits to their chart today; read the moon instead.",
    shelf.length ? `From your library (keyword matches, may not fit):\n${shelf.map((p) => `[${p.title}${p.author ? `, ${p.author}` : ""}] "${p.text.slice(0, 1200)}"`).join("\n\n")}` : "",
    recent.length ? `Their recent entries:\n${recent.slice(0, 12).map((e) => line(e, tz)).join("\n")}` : "No entries yet.",
    `Language: ${lang}.`,
  ].filter(Boolean).join("\n\n");

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 3000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + RULES, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: context }],
    });
    if (msg.stop_reason === "refusal") return json({ error: "No reading today." }, 502);
    const out = Out.safeParse(JSON.parse(textOf(msg)));
    if (!out.success) return json({ error: "No reading today." }, 502);
    const books = new Set(shelf.map((p) => p.title));
    return json({ line: out.data.line, more: out.data.more, sources: out.data.sources.filter((s) => books.has(s) || [...books].some((b) => b.startsWith(s) || s.startsWith(b))) });
  } catch (e: any) {
    console.error(e);
    return json({ error: `Diane couldn't read the sky just now. (${why(e)})` }, 502);
  }
}
