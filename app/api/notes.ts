import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { client, MODEL, json, authorized, missingKey, line, textOf, why, type EntryIn } from "./_shared.js";

// Two small things Diane writes on her own:
// - "moons": one sentence for each finished lunar chapter in Entries (kept on the device; a past moon never changes).
// - "note": now and then, an unprompted note on Today, about something she noticed. She may decline.
const MOONS = `
## Task: one sentence per moon
Each block below is one finished lunar cycle (new moon to new moon) of the user's entries. For each, write one sentence in your voice, 8 to 20 words, that says what that month was about, from the entries only: the thread that ran through it, in the user's own words where you can. Specific before poetic; a dry touch is welcome if it lands on the first read. No dates (they're shown already), no markdown.
Answer as JSON: {"moons": [{"key": "...", "line": "..."}]}, keys unchanged.`;

const NOTE = `
## Task: a note from Diane
You may leave the user a short unprompted note on the app's front page: something you noticed across their recent entries that they may not have seen. A small, real thing with evidence ("You've mentioned the mandarinas three times this week. Either buy more or tell me what they mean."), a good streak worth celebrating, a person who disappeared from the entries, a question that's been waiting, or a link the app's counting found (given below, with its strength). 1 to 2 sentences, in your voice, with one dry line if it fits. Never a prediction, a warning, or a diagnosis; never something heavy dropped without care; never repeat the previous note.
If nothing is worth saying, return an empty note: silence is allowed and often better.
Answer as JSON: {"note": "..."}.`;

const Moons = z.object({ moons: z.array(z.object({ key: z.string(), line: z.string() })) });
const Note = z.object({ note: z.string() });
const moonsSchema = { type: "object", additionalProperties: false, required: ["moons"], properties: { moons: { type: "array", items: { type: "object", additionalProperties: false, required: ["key", "line"], properties: { key: { type: "string" }, line: { type: "string" } } } } } };
const noteSchema = { type: "object", additionalProperties: false, required: ["note"], properties: { note: { type: "string" } } };

export const config = { maxDuration: 60 };
export const POST = (req: Request) => handle(req).catch((e) => { console.error(e); return json({ error: `Diane hit a server error (${why(e)})` }, 500); });

async function handle(req: Request) {
  const noKey = missingKey(); if (noKey) return noKey;
  if (!(await authorized(req))) return json({ error: "Sign in first." }, 401);
  const body = (await req.json()) as {
    task: "moons" | "note"; tz?: string; lang?: string;
    moons?: { key: string; title: string; entries: EntryIn[] }[];
    entries?: EntryIn[]; findings?: string[]; last?: string; name?: string;
  };
  const lang = body.lang ? `\n\nWrite in this language: ${body.lang}.` : "";
  const ask = async (task: string, schema: { [key: string]: unknown }, content: string, effort: "low" | "medium") => {
    const msg = await client.beta.messages.create({
      model: MODEL, max_tokens: 6000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      output_config: { effort, format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + task, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: content + lang }],
    });
    return msg.stop_reason === "refusal" ? "{}" : textOf(msg) || "{}";
  };

  try {
    if (body.task === "moons") {
      const moons = (body.moons ?? []).slice(0, 8);
      if (!moons.length) return json({ moons: [] });
      const content = moons.map((m) => `### ${m.key} — ${m.title}\n` + m.entries.slice(0, 20).map((e) => line(e, body.tz)).join("\n")).join("\n\n");
      const parsed = Moons.safeParse(JSON.parse(await ask(MOONS, moonsSchema, content, "low")));
      const keys = new Set(moons.map((m) => m.key));
      return json({ moons: parsed.success ? parsed.data.moons.filter((m) => keys.has(m.key) && m.line.trim()) : [] });
    }
    if (body.task === "note") {
      const entries = (body.entries ?? []).slice(0, 40);
      if (entries.length < 5) return json({ note: "" });
      const content = [
        body.name ? `The user's name: ${body.name}.` : "",
        body.findings?.length ? "What the app's counting found:\n" + body.findings.map((f) => "- " + f).join("\n") : "",
        body.last ? `Your previous note: "${body.last}"` : "",
        "Recent entries, newest first:", entries.map((e) => line(e, body.tz)).join("\n\n"),
      ].filter(Boolean).join("\n\n");
      const parsed = Note.safeParse(JSON.parse(await ask(NOTE, noteSchema, content, "medium")));
      return json({ note: parsed.success ? parsed.data.note.trim() : "" });
    }
    return json({ error: "Unknown task." }, 400);
  } catch (e: any) {
    console.error(e);
    return json({ error: e?.status === 401 ? "The Claude API key is missing or wrong." : `Diane couldn't write just now. (${why(e)})` }, 502);
  }
}
