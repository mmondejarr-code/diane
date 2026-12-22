import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { MAJORS } from "../src/lib/tarot.js";
import { client, MODEL, json, enter, failed, line, textOf, clip, entriesIn, list, zone } from "./_shared.js";

export const PLANTS = ["marigold", "rue", "rosemary", "lavender", "yarrow", "mugwort", "chamomile", "sage", "damiana", "passionflower"] as const;

// The app has already counted. Each pattern arrives with its numbers; Claude names it, reads it, and phrases it.
interface PatternIn {
  id: string; kind: "waking" | "dream" | "bridge"; shown: string; count: number; pool: number; trend: string; strength: number;
  findings: { text: string; strength: number }[]; evidence: string[];
}

const Named = z.object({
  id: z.string(), title: z.string(), key: z.string(), reading: z.string(), plant: z.enum(PLANTS), question: z.string(),
  archetype: z.number().int(), card_holds: z.string(), card_echo: z.string(), card_echo_ids: z.array(z.string()), card_invitation: z.string(),
});
const Out = z.object({ patterns: z.array(Named) });
const str = { type: "string" };
const schema = {
  type: "object", additionalProperties: false, required: ["patterns"],
  properties: {
    patterns: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["id", "title", "key", "reading", "plant", "question", "archetype", "card_holds", "card_echo", "card_echo_ids", "card_invitation"],
        properties: {
          id: str, title: str, key: str, reading: str, plant: { type: "string", enum: [...PLANTS] }, question: str,
          archetype: { type: "integer" }, card_holds: str, card_echo: str, card_echo_ids: { type: "array", items: str }, card_invitation: str,
        },
      },
    },
  },
};

const TASK = `
## Task: name and read the patterns
The app has already done the counting. Each pattern below comes with its kind, how often it shows up, and its findings: the conditions under which it shows up more than usual, each rated ●●● Strong, ●●○ Some, ●○○ Maybe (○○○ means no condition stood out). You never invent a number, a finding or a link the app didn't find. Three kinds, never mixed:
- waking: from day entries, compared with the user's other days.
- dream: from dreams, compared with the user's other dreams. A dream's mood is the dream's, not the user's.
- bridge: something from the days followed by something in dreams within two days, compared with dreams in general. Say "follows", never "causes".

For each pattern, return its id unchanged and:
- title: a short, plain name in the user's language, 2 to 5 words ("Work at the full moon", "Water after your sister").
- key: the strongest finding as a few words in the user's language, starting with "Mostly" or similar ("Mostly around full moons", "Mostly on Sundays"). Only from a Strong or Some finding; otherwise "".
- reading: 2 to 4 sentences in your voice, specific before poetic: the count, then the user's own words from the entries, then what it might mean (IFS: a part doing a job), offered as a possibility. With only Maybe findings, say plainly it could be chance and more entries will tell. The sky never causes anything: it keeps meeting the pattern. No markdown.
- plant: the herbarium plant whose meaning fits: marigold = grief, what you carry; rue = boundaries, saying no; rosemary = memory, the past returning; lavender = sleep; yarrow = the body, pain; mugwort = dreams; chamomile = anxiety; sage = endings, clearing; damiana = desire, love; passionflower = a mind that won't stop.
- question: one question to sit with, in the user's language.
- archetype: only when the pattern clearly embodies one of the Tarot de Marseille's Major Arcana, its number (Marseille numbering: VIII is Justice, XI is Strength, XIII has no name); otherwise -1. Don't force it: most patterns have none.
- card_holds: if there is an archetype, 2 to 3 sentences on what the card traditionally holds (its image and meaning in the Marseille tradition), labelled as tradition. Otherwise "".
- card_echo: if there is an archetype, 2 to 3 sentences on how the user's pattern echoes the card, with the user's words. An image to think with, never a verdict. Otherwise "".
- card_echo_ids: the ids of the entries card_echo draws on, from that pattern's own evidence. Otherwise [].
- card_invitation: if there is an archetype, one or two sentences: a small practice or question the card offers for this pattern, which the user can decline. Otherwise "".
The cards: ${MAJORS.map((c) => `${c.n} ${c.fr || "(XIII, no name)"}`).join(", ")}.`;

export const config = { maxDuration: 60 };
export const POST = (req: Request) => handle(req).catch((e) => failed(e));

async function handle(req: Request) {
  const { body, no } = await enter(req); if (no) return no;
  const tz = zone(body.tz), lang = clip(body.lang, 20), entries = entriesIn(body.entries, 40);
  // A few at a time: the app sends several requests rather than one that would run out of time.
  const patterns: PatternIn[] = list(body.patterns, 4).filter((p) => p && typeof p.id === "string").map((p) => ({
    id: clip(p.id, 200), kind: p.kind, shown: clip(p.shown, 200), count: Number(p.count) || 0, pool: Number(p.pool) || 0, trend: clip(p.trend, 20), strength: Number(p.strength) || 0,
    findings: list(p.findings, 12).map((f) => ({ text: clip(f?.text, 400), strength: Number(f?.strength) || 0 })), evidence: list(p.evidence, 8).map(String),
  }));
  if (!patterns.length) return json({ patterns: [] });

  const byId = new Map(entries.map((e) => [e.id, e]));
  const dots = ["○○○", "●○○", "●●○", "●●●"];
  const block = patterns.map((p) => [
    `### ${p.id} (${p.kind}) — "${p.shown}": in ${p.count} of ${p.pool} ${p.kind === "waking" ? "day entries" : "dreams"}; trend: ${p.trend}`,
    p.findings.length ? p.findings.map((f) => `- ${dots[f.strength]} ${f.text}`).join("\n") : "- ○○○ no condition stands out yet",
    "Entries:", p.evidence.slice(0, 8).map((id) => byId.get(id)).filter(Boolean).map((e) => line(e!, tz)).join("\n"),
  ].join("\n")).join("\n\n");

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + TASK, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: block + (lang ? `\n\nWrite every field in this language: ${lang}.` : "") }],
    });
    const parsed = Out.safeParse(JSON.parse(textOf(msg) || "{}"));
    if (!parsed.success) return failed(parsed.error);
    // The model phrases; code keeps the facts. Unknown ids and cards are dropped.
    const ids = new Map(patterns.map((p) => [p.id, p]));
    const named = parsed.data.patterns.filter((n) => ids.has(n.id)).map((n) => {
      const p = ids.get(n.id)!;
      const card = n.archetype >= 0 && n.archetype <= 21 && n.card_echo.trim()
        ? { n: n.archetype, holds: n.card_holds, echo: n.card_echo, echoIds: n.card_echo_ids.filter((id) => p.evidence.includes(id)), invitation: n.card_invitation }
        : null;
      return { id: n.id, title: n.title, key: p.strength >= 2 ? n.key : "", reading: n.reading, plant: n.plant, question: n.question, card };
    });
    return json({ patterns: named });
  } catch (e) { return failed(e); }
}
