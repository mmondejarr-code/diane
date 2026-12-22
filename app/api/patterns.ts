import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { MAJORS } from "../src/lib/tarot.js";
import { client, MODEL, json, authorized, missingKey, line, textOf, why, type EntryIn } from "./_shared.js";

export const PLANTS = ["marigold", "rue", "rosemary", "lavender", "yarrow", "mugwort", "chamomile", "sage", "damiana", "passionflower"] as const;

const Pattern = z.object({
  title: z.string(),
  reading: z.string(),
  plant: z.enum(PLANTS),
  evidence_ids: z.array(z.string()),
  counter_ids: z.array(z.string()),
  question: z.string(),
  archetype: z.number().int(),
  archetype_line: z.string(),
});
const Out = z.object({ patterns: z.array(Pattern) });

// Written by hand: structured outputs need every object closed and every field required.
const schema = {
  type: "object", additionalProperties: false, required: ["patterns"],
  properties: {
    patterns: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["title", "reading", "plant", "evidence_ids", "counter_ids", "question", "archetype", "archetype_line"],
        properties: {
          title: { type: "string" },
          reading: { type: "string" },
          plant: { type: "string", enum: [...PLANTS] },
          evidence_ids: { type: "array", items: { type: "string" } },
          counter_ids: { type: "array", items: { type: "string" } },
          question: { type: "string" },
          archetype: { type: "integer" },
          archetype_line: { type: "string" },
        },
      },
    },
  },
};

const TASK = `
## Task: patterns
Look across all the entries below for patterns: links between mood, body, people, places, time, weather, dreams and the sky, including ones the user never asked about. Return up to 6, the strongest first.

For each pattern:
- title: a short plain name, in the user's language.
- reading: 2-4 sentences in your voice. Specific first: the count and the user's own words. Then what it might mean (IFS: a part doing a job), labelled as a possibility. No markdown.
- plant: the herbarium plant whose meaning fits: marigold = grief, what you carry; rue = boundaries, saying no; rosemary = memory, the past returning; lavender = sleep; yarrow = the body, pain; mugwort = dreams; chamomile = anxiety; sage = endings, clearing; damiana = desire, love; passionflower = a mind that won't stop.
- evidence_ids: ids of the entries that show the pattern. Only real ids from the list.
- counter_ids: ids of entries where the condition happened but the pattern did not. Be honest: this is how the user can check you.
- question: one question for the user.
- archetype: only when the pattern clearly embodies one of the Tarot de Marseille's Major Arcana, its number (Marseille numbering: VIII is Justice, XI is Strength, XIII has no name); otherwise -1. Don't force it: most patterns have none. A recurring house in dreams may be La Maison Dieu; a cycle that keeps returning, La Roue de Fortune; a long suspension or waiting, Le Pendu.
- archetype_line: if there is an archetype, one sentence in the user's language on how the pattern echoes the card, as an image to think with, never a verdict. The card's name is shown above it, so don't start with the name. Otherwise "".
The cards: ${MAJORS.map((c) => `${c.n} ${c.fr || "(XIII, no name)"}`).join(", ")}.
Include a sky pattern (moon phase, retrograde) only if the entries support it; if the user seems to believe in one the data does not support, you may report that as a pattern that made no difference.`;

// Claude can take more than the default 10 seconds to think.
export const config = { maxDuration: 60 };

// Any error, anywhere in the handler, comes back as a readable message instead of a bare 500.
export const POST = (req: Request) => handle(req).catch((e) => { console.error(e); return json({ error: `Diane hit a server error (${why(e)})` }, 500); });

async function handle(req: Request) {
  const noKey = missingKey(); if (noKey) return noKey;
  if (!(await authorized(req))) return json({ error: "Sign in first." }, 401);
  const { entries = [], tz, lang } = (await req.json()) as { entries: EntryIn[]; tz?: string; lang?: string };
  if (entries.length < 12) return json({ patterns: [], growing: true });

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "high", format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + TASK, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: entries.map((e) => line(e, tz)).join("\n\n") + (lang ? `\n\nWrite every field in this language: ${lang}.` : "") }],
    });
    const parsed = Out.safeParse(JSON.parse(textOf(msg) || "{}"));
    if (!parsed.success) return json({ error: "Diane's notes came back unreadable. Try again." }, 502);

    // The model proposes; code verifies. Unknown ids are dropped and every count is computed here.
    const known = new Set(entries.map((e) => e.id));
    const patterns = parsed.data.patterns.map((p) => {
      const evidence = [...new Set(p.evidence_ids.filter((id) => known.has(id)))];
      const counter = [...new Set(p.counter_ids.filter((id) => known.has(id) && !evidence.includes(id)))];
      const total = evidence.length + counter.length;
      const ratio = total ? evidence.length / total : 0;
      const status = evidence.length >= 4 && ratio >= 0.6 ? "holds" : evidence.length >= 2 && ratio >= 0.5 ? "hunch" : "no_difference";
      const archetype = p.archetype >= 0 && p.archetype <= 21 && p.archetype_line.trim() ? { card: p.archetype, line: p.archetype_line.trim() } : null;
      return { title: p.title, reading: p.reading, plant: p.plant, question: p.question, archetype, evidence, counter, status, count: `${evidence.length} of ${total}` };
    }).filter((p) => p.evidence.length + p.counter.length > 0);
    return json({ patterns });
  } catch (e: any) {
    console.error(e);
    return json({ error: e?.status === 401 ? "The Claude API key is missing or wrong." : `Diane couldn't read the patterns just now. (${why(e)})` }, 502);
  }
}
