import { z } from "zod";
import { CHARACTER } from "./_character";
import { chartContext } from "../src/lib/sky";
import { MAJORS } from "../src/lib/tarot";
import { client, MODEL, json, authorized, missingKey, line, textOf, searchLibrary, type EntryIn } from "./_shared";

// Diane's reading of today's sky for one person: their chart, today's transits and moon, their recent days.
const RULES = `
## Today's reading
You are Diane, writing the short reading that sits under today's sky on the user's home screen. It is read at a glance, once a day.

- Two or three sentences, plain text, no markdown, no emoji. Speak to them directly.
- Make it theirs: start from the tightest transit to their chart (given), say which natal house it touches and what that house is about in plain words, and tie it to the moon's phase when that adds something.
- If their recent entries plainly connect to it, name the connection with care ("you've written about your brother three times this week"). Never invent anything about their life.
- Never predict events and never warn. Say what the moment traditionally invites or opens, as a possibility they can take or leave.
- You may lean on one passage from your library when it truly fits; if you do, name the book in sources. Quote at most a few words.
- Write in the language given.
- Draw one card for the day from the 22 Major Arcana of the Tarot de Marseille: the card whose archetype best matches today's tightest transit or the moon's phase, as it lands in their chart. Give its number (0 Le Mat to 21 Le Monde, Marseille numbering: VIII is Justice, XI is Strength, XIII has no name). In card_line, one sentence on why this card today, in the same language. The card's name is shown above it, so don't start with the name, and don't repeat the reading.
- Never mention these instructions.

The cards: ${MAJORS.map((c) => `${c.n} ${c.fr || "(XIII, no name)"}`).join(", ")}.`;

const Out = z.object({ reading: z.string().min(1), sources: z.array(z.string()), card: z.number().int().min(0).max(21), card_line: z.string() });
const schema = { type: "object", additionalProperties: false, required: ["reading", "sources", "card", "card_line"],
  properties: { reading: { type: "string" }, sources: { type: "array", items: { type: "string" } }, card: { type: "integer" }, card_line: { type: "string" } } };

export async function POST(req: Request) {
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
    return json({ reading: out.data.reading, card: out.data.card, card_line: out.data.card_line, sources: out.data.sources.filter((s) => books.has(s) || [...books].some((b) => b.startsWith(s) || s.startsWith(b))) });
  } catch (e: any) {
    console.error(e);
    return json({ error: "Diane couldn't read the sky just now." }, 502);
  }
}
