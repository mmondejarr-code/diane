import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { client, MODEL, json, enter, failed, line, textOf, consult, clip, entriesIn, list, spanish, zone } from "./_shared.js";

// "Ask Diane about this": a short conversation about one pattern, grounded in its counts and its entries.
const TASK = `
## Task: questions about one pattern
The user is asking about one of their patterns. The app counted it; you have its numbers, its findings (●●● Strong, ●●○ Some, ●○○ Maybe), and the entries where it shows up. Answer the latest question in your voice, briefly: 2 to 5 sentences, conversational, no markdown, no lists.
- Use only what's here. Never invent a count, a date, a finding, or something the user said. If the entries can't answer the question, say so plainly and say what would (more entries, a different kind of entry, a question for the user).
- When you lean on an entry, cite it right after the claim as [[id]], with its id from the list, so the app can link it.
- If a finding is only Maybe, or the user reads more into it than the counts allow, say it could be chance.
- The sky keeps meeting a pattern; it never causes it. A pattern is a part doing a job (IFS): be curious about it before clever.
- You may be given passages from your library. When one sheds real light on the pattern, use its idea in your own words and name the author or title in passing; only what is actually in the passage, one book at most. It says something about people, never about whether the counts are true.
- You may end with one question back, only when it would help.
Answer as JSON: {"answer": "..."}.`;

const patternIn = (p: any) => (p && typeof p === "object" ? {
  kind: clip(p.kind, 10), shown: clip(p.shown, 200), title: clip(p.title, 200) || undefined, reading: clip(p.reading, 2000), count: Number(p.count) || 0, pool: Number(p.pool) || 0,
  findings: list(p.findings, 12).map((f) => ({ text: clip(f?.text, 400), strength: Number(f?.strength) || 0 })),
} : null);

const Out = z.object({ answer: z.string() });
const schema = { type: "object", additionalProperties: false, required: ["answer"], properties: { answer: { type: "string" } } };

export const config = { maxDuration: 60 };
export const POST = (req: Request) => handle(req).catch((e) => failed(e));

async function handle(req: Request) {
  const { body, no } = await enter(req); if (no) return no;
  const entries = entriesIn(body.entries, 24), talk = list(body.talk, 40), question = body.question, tz = zone(body.tz), lang = clip(body.lang, 20);
  const pattern = patternIn(body.pattern);
  const q = String(question).trim().slice(0, 1000);
  if (!q || !pattern) return json({ error: "Ask me something.", code: "bad" }, 400);
  const { shelf } = await consult(`A pattern in someone's journal: ${pattern.title ?? pattern.shown}. ${pattern.reading}\nTheir question: ${q}`, [], 4);
  const dots = ["○○○", "●○○", "●●○", "●●●"];
  const context = [
    `Pattern (${pattern.kind}): "${pattern.title ?? pattern.shown}". In ${pattern.count} of ${pattern.pool} ${pattern.kind === "waking" ? "day entries" : "dreams"}.`,
    pattern.findings.length ? pattern.findings.map((f) => `- ${dots[f.strength] ?? ""} ${f.text}`).join("\n") : "- No condition stands out yet.",
    pattern.reading ? `What you told the user before: "${pattern.reading}"` : "",
    shelf.length ? `From your library (found by theme; some may not fit):\n${shelf.map((p) => `[${p.title}${p.author ? `, ${p.author}` : ""}] "${p.text.slice(0, 1200)}"`).join("\n\n")}` : "",
    "Entries:", entries.map((e) => line(e, tz)).join("\n\n"),
  ].filter(Boolean).join("\n");
  const messages = [
    { role: "user" as const, content: context + "\n\n(The conversation follows.)" },
    { role: "assistant" as const, content: "Understood." },
    ...talk.slice(-10).map((t) => ({ role: t.who === "you" ? ("user" as const) : ("assistant" as const), content: clip(t?.text, 4000) || "…" })),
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
    if (msg.stop_reason === "refusal") return json({ answer: spanish(lang) ? "Por ahí prefiero no meterme. ¿Me lo preguntas de otra forma?" : "I'd rather not go there. Ask me another way?" });
    const parsed = Out.safeParse(JSON.parse(textOf(msg) || "{}"));
    if (!parsed.success) return failed(parsed.error);
    // Only real ids stay linked.
    const known = new Set(entries.map((e) => e.id));
    const answer = parsed.data.answer.replace(/\[\[([^\]]+)\]\]/g, (m, id) => (known.has(id) ? m : ""));
    return json({ answer });
  } catch (e) { return failed(e); }
}
