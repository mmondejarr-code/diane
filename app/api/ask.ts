import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { client, MODEL, json, authorized, missingKey, line, textOf, why, type EntryIn } from "./_shared.js";

// "Ask Diane about this": a short conversation about one pattern, grounded in its counts and its entries.
const TASK = `
## Task: questions about one pattern
The user is asking about one of their patterns. The app counted it; you have its numbers, its findings (●●● Strong, ●●○ Some, ●○○ Maybe), and the entries where it shows up. Answer the latest question in your voice, briefly: 2 to 5 sentences, conversational, no markdown, no lists.
- Use only what's here. Never invent a count, a date, a finding, or something the user said. If the entries can't answer the question, say so plainly and say what would (more entries, a different kind of entry, a question for the user).
- When you lean on an entry, cite it right after the claim as [[id]], with its id from the list, so the app can link it.
- If a finding is only Maybe, or the user reads more into it than the counts allow, say it could be chance.
- The sky keeps meeting a pattern; it never causes it. A pattern is a part doing a job (IFS): be curious about it before clever.
- You may end with one question back, only when it would help.
Answer as JSON: {"answer": "..."}.`;

const Out = z.object({ answer: z.string() });
const schema = { type: "object", additionalProperties: false, required: ["answer"], properties: { answer: { type: "string" } } };

export const config = { maxDuration: 60 };
export const POST = (req: Request) => handle(req).catch((e) => { console.error(e); return json({ error: `Diane hit a server error (${why(e)})` }, 500); });

async function handle(req: Request) {
  const noKey = missingKey(); if (noKey) return noKey;
  if (!(await authorized(req))) return json({ error: "Sign in first." }, 401);
  const { pattern, entries = [], talk = [], question = "", tz, lang } = (await req.json()) as {
    pattern: { id: string; kind: string; shown: string; count: number; pool: number; findings: { text: string; strength: number }[]; title?: string; reading?: string };
    entries: EntryIn[]; talk: { who: string; text: string }[]; question: string; tz?: string; lang?: string;
  };
  const q = String(question).trim().slice(0, 1000);
  if (!q || !pattern) return json({ error: "Ask me something." }, 400);
  const dots = ["○○○", "●○○", "●●○", "●●●"];
  const context = [
    `Pattern (${pattern.kind}): "${pattern.title ?? pattern.shown}". In ${pattern.count} of ${pattern.pool} ${pattern.kind === "waking" ? "day entries" : "dreams"}.`,
    pattern.findings.length ? pattern.findings.map((f) => `- ${dots[f.strength] ?? ""} ${f.text}`).join("\n") : "- No condition stands out yet.",
    pattern.reading ? `What you told the user before: "${pattern.reading}"` : "",
    "Entries:", entries.map((e) => line(e, tz)).join("\n\n"),
  ].filter(Boolean).join("\n");
  const messages = [
    { role: "user" as const, content: context + "\n\n(The conversation follows.)" },
    { role: "assistant" as const, content: "Understood." },
    ...talk.slice(-10).map((t) => ({ role: t.who === "you" ? ("user" as const) : ("assistant" as const), content: t.text })),
    { role: "user" as const, content: q + (lang ? `\n\n(Answer in ${lang}.)` : "") },
  ];
  // Messages must alternate; merge any two in a row from the same side.
  const merged = messages.reduce<typeof messages>((acc, m) => { const last = acc[acc.length - 1]; if (last && last.role === m.role) last.content += "\n\n" + m.content; else acc.push({ ...m }); return acc; }, []);

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + TASK, cache_control: { type: "ephemeral" } }],
      messages: merged,
    });
    if (msg.stop_reason === "refusal") return json({ answer: "I'd rather not go there. Ask me another way?" });
    const parsed = Out.safeParse(JSON.parse(textOf(msg) || "{}"));
    if (!parsed.success) return json({ error: "Diane's answer came back unreadable. Try again." }, 502);
    // Only real ids stay linked.
    const known = new Set(entries.map((e) => e.id));
    const answer = parsed.data.answer.replace(/\[\[([^\]]+)\]\]/g, (m, id) => (known.has(id) ? m : ""));
    return json({ answer });
  } catch (e: any) {
    console.error(e);
    return json({ error: e?.status === 401 ? "The Claude API key is missing or wrong." : `Diane couldn't answer just now. (${why(e)})` }, 502);
  }
}
