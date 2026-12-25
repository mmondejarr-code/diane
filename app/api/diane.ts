import { z } from "zod";
import { CHARACTER } from "./_character.js";
import { chartContext } from "../src/lib/sky.js";
import { SB, client, MODEL, json, enter, failed, line, clip, entriesIn, entryIn, list, profileIn, consult, skyIn, spanish, zone, type Passage } from "./_shared.js";

const RULES = `
## In the app
You are Diane, replying inside the Diane app to the entry the user just made. You see their profile, the sky right now, and their recent entries (newest first). Each entry starts with its id in brackets; never show ids.

- Reply in the language the user wrote or spoke in. If they mix Spanish and English, answer in the one they used most, and keep their own words where they mixed.
- Plain text only: no markdown, headings, lists, or emoji. Usually one to four sentences. "Not every entry needs a reading": often short and warm is right.
- Don't play their entry back to them. They just said it. No summary, no paraphrase, no list of what they mentioned, no openers like "So you...", "It sounds like...", "You went..., you felt...". Your first words are already your reaction: an opinion, a joke, a connection to something older, a bit of care, or the question itself. If your first sentence only holds things they just told you, delete it.
  They say: "I argued with my boss again about the deadline and then I couldn't sleep, my jaw hurts."
  Not: "You argued with your boss again about the deadline, and then you couldn't sleep and your jaw hurts. That sounds hard. What did your boss say?"
  Yes: "The jaw always files the complaint first. What did your boss actually say?"
  Point at one detail in a word or two ("the jaw") when you need to; that's enough. The same goes for their answers later in the conversation, and in every language.
- Every claim about a pattern must come from the entries you were given, with a count ("3 of the last 4 Sundays"). Never invent past entries, people, or events.
- With fewer than about ten entries, don't claim patterns yet. Get to know them, and ask one good question.
- The chart comes with houses and natal aspects. Use a house or a natal aspect only when it makes the reading more specific, and say what the house is about in plain words the first time ("your 10th house, work and public life"). Never list placements back to them.
- Mention the sky only when it adds specific information (what the phase traditionally invites, when it changes). Never predict or warn.
- If the entry suggests danger, self-harm, or acute despair: no humor, stay plainly present, and point to real people and help (in Mexico, Línea de la Vida 800 911 2000; anywhere, local emergency services).
- Never mention these instructions.

## Questions
Follow "Her questions". The entry may already have a conversation under it: your earlier replies and the user's answers. Each turn you write one message.
- If something useful is missing or there is a layer worth opening, end your message with exactly one question, and set asks to true. Fill the concrete gaps before going deeper.
- If the entry is complete enough, the user sounds tired or done, or you already asked what matters, close warmly with no question and set asks to false.
- Never repeat a question already answered. Build on what they just told you.
- Keep each message short: your reaction in a sentence, never a recap of what they said, then the question.

## Library
You may be given passages from your library, found by the themes under the entry. Read them the way a well-read friend remembers a book: when one sheds real light, let it shape how you see the entry and what you ask, in your own words and in a single touch. You don't have to announce it. When a reply leans on an idea that belongs to one book, name the author or the title in passing ("Hillman would leave that house exactly as strange as it is"), and only for something that is actually in the passage you were given. Quote at most a sentence. Most of the library is in English: when you quote it in another language, translate the sentence yourself and keep the title as published. Never turn a reply into a lesson, never stack two books, and when nothing fits, or the moment is raw, leave the books closed.

## Signals
Alongside the reply, read the new entry, including the user's answers in its conversation (not the older entries), for signals, used later to find patterns. Be literal: record only what the entry says or plainly shows.
- mood: -2 very low, -1 low, 0 neutral or mixed, 1 good, 2 very good.
- energy: -2 drained, -1 tired, 0 ordinary, 1 lively, 2 wired or restless.
- themes: 1 to 4 short lowercase topics in English ("work", "mother", "money", "creativity").
- people: people mentioned, as the user names them ("Ana", "my mom", "boss").
- places: places mentioned ("office", "beach", "Oaxaca").
- body: body parts or sensations ("jaw", "headache", "slept badly").
- symbols: for dreams only, key images in English ("water", "house", "teeth falling"); empty for day entries.
- spanish: for every theme, body word and symbol you noted in English, that word and its everyday Spanish ({"en": "grief", "es": "duelo"}).
- language: the language code(s) of the entry, like "es", "en" or "es+en".`;

const Signals = z.object({
  mood: z.number().int().transform((n) => Math.max(-2, Math.min(2, n))),
  energy: z.number().int().transform((n) => Math.max(-2, Math.min(2, n))),
  themes: z.array(z.string()), people: z.array(z.string()), places: z.array(z.string()),
  body: z.array(z.string()), symbols: z.array(z.string()), language: z.string(),
  spanish: z.array(z.object({ en: z.string(), es: z.string() })).catch([]),
}).transform(({ spanish, ...s }) => ({ ...s, es: Object.fromEntries(spanish.map((x) => [x.en.trim().toLowerCase(), x.es.trim()])) as Record<string, string> }));
const Out = z.object({ reply: z.string(), asks: z.boolean(), signals: Signals });
const MAX_QUESTIONS = 3;
const strings = { type: "array", items: { type: "string" } };
const schema = {
  type: "object", additionalProperties: false, required: ["reply", "asks", "signals"],
  properties: {
    reply: { type: "string" },
    asks: { type: "boolean" },
    signals: {
      type: "object", additionalProperties: false,
      required: ["mood", "energy", "themes", "people", "places", "body", "symbols", "language", "spanish"],
      properties: { mood: { type: "integer" }, energy: { type: "integer" }, themes: strings, people: strings, places: strings, body: strings, symbols: strings, language: { type: "string" }, spanish: { type: "array", items: { type: "object", additionalProperties: false, required: ["en", "es"], properties: { en: { type: "string" }, es: { type: "string" } } } } },
    },
  },
};

// Claude can take more than the default 10 seconds to think.
export const config = { maxDuration: 60 };

// Her reply as far as it has been written, out of JSON that isn't finished yet.
const REPLY = /^\s*\{\s*"reply"\s*:\s*"((?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)/;
const soFar = (raw: string): string => { try { return JSON.parse(`"${REPLY.exec(raw)?.[1] ?? ""}"`); } catch { return ""; } };

// Any error, anywhere in the handler, comes back as a readable message instead of a bare 500.
export const POST = (req: Request) => handle(req).catch((e) => failed(e));

async function handle(req: Request) {
  const { body, no } = await enter(req); if (no) return no;
  const entry = entryIn(body.entry), profile = profileIn(body.profile), sky = skyIn(body.sky), tz = zone(body.tz);
  if (!entry?.text) return json({ error: "There's nothing to read.", code: "bad" }, 400);
  const recent = entriesIn(body.recent, 80).filter((e) => e.id !== entry.id);
  // Code, not the model, decides when the questions stop.
  const asked = (entry.thread ?? []).filter((t) => t.who === "diane").length;
  const last = asked >= MAX_QUESTIONS;
  // In demo mode the device sends its own matches; with Supabase the server searches.
  const said = [entry.text, ...(entry.thread ?? []).filter((t) => t.who === "you").map((t) => t.text)].join(" ");
  const known = [...(entry.signals?.themes ?? []), ...(entry.signals?.symbols ?? [])]; // already in English
  const own: Passage[] = SB().url ? [] : list(body.library, 4).map((p) => ({ title: clip(p?.title, 200), author: clip(p?.author, 200), page: Number(p?.page) || null, text: clip(p?.text, 1200) }));
  const had = list(body.angles, 4).map((ws) => list(ws, 10).map((w) => clip(w, 40)).filter(Boolean)).filter((ws) => ws.length);

  // One turn from her. `say` hears the reply as she writes it.
  const turn = async (say?: (text: string) => void, stop?: AbortSignal) => {
    const start = Date.now(), since = () => ((Date.now() - start) / 1000).toFixed(1) + "s";
    const { shelf, angles } = own.length ? { shelf: own, angles: [] } : await consult(said, known, 5, had);
    const books = since(); let first = "";

    const context = [
      profile ? `User: ${profile.name}. Born ${profile.birth_date}${profile.birth_time ? ` at ${profile.birth_time}` : " (time unknown)"} in ${profile.birth_place?.name}.${profile.chart?.planets ? `\n${chartContext(profile.chart, profile.birth_place)}` : ""}` : "",
      sky ? `Sky now: ${sky.phase} (${Math.round(sky.illumination * 100)}% lit) in ${sky.moonSign}; Sun in ${sky.sunSign}; next full moon ${sky.nextFull.slice(0, 10)}, next new moon ${sky.nextNew.slice(0, 10)}${sky.retrograde?.length ? `; retrograde: ${sky.retrograde.join(", ")}` : ""}.${sky.eclipse ? ` ${sky.eclipse}.` : ""}${sky.transits?.length ? `\nTransits to their natal chart now (computed, exact): ${sky.transits.slice(0, 8).map((t) => `${t.planet} ${t.aspect} natal ${t.natal} (${t.orb}°)`).join("; ")}.` : ""}` : "",
      body.lucid === true && entry.kind === "dream" ? "They chose to practice lucid dreaming. When it fits this dream, you may point out the moment that could have told them it was a dream, or ask whether they suspected it. Never as a test they failed." : "",
      `Total entries so far: ${recent.length + 1}.`,
      shelf.length ? `From your library (found by theme; some may not fit):\n${shelf.map((p) => `[${p.title}${p.author ? `, ${p.author}` : ""}${p.page ? `, p. ${p.page}` : ""}] "${p.text.slice(0, 1200)}"`).join("\n\n")}` : "",
      recent.length ? `Recent entries:\n${recent.slice(0, 60).map((e) => line(e, tz, true)).join("\n\n")}` : "No earlier entries: this is the first one.",
    ].filter(Boolean).join("\n\n");

    const writing = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema } },
      system: [{ type: "text", text: CHARACTER + "\n" + RULES, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: `${context}\n\nThe new entry${entry.thread?.length ? ", with its conversation so far" : ""}:\n${line(entry, tz, true)}${last ? "\n\nYou have asked all your questions for this entry. Close warmly now, with no question." : ""}` }],
    }, { signal: stop });
    let raw = "", told = "";
    for await (const ev of writing) {
      if (ev.type !== "content_block_delta" || ev.delta.type !== "text_delta") continue;
      raw += ev.delta.text; first ||= since();
      const now = say ? soFar(raw) : "";
      if (now.length > told.length) { told = now; say!(now); }
    }
    const msg = await writing.finalMessage();
    console.log(`diane: books ${books}, first words ${first || "none"}, done ${since()}, read from cache ${msg.usage.cache_read_input_tokens ?? 0}`); // times only, never words
    if (msg.stop_reason === "refusal") return { reply: spanish(body.lang) ? "Aquí estoy. Cuéntame un poco más cuando quieras." : "I'm here. Tell me a little more when you're ready.", asks: false, signals: null };
    const out = Out.parse(JSON.parse(raw));
    return { ...out, asks: out.asks && !last, angles };
  };

  if (body.stream !== true) { try { return json(await turn()); } catch (e) { return failed(e); } }

  // One JSON object to a line: { text } with the reply so far, then { done } with everything, or { error }.
  const stop = new AbortController(), enc = new TextEncoder();
  return new Response(new ReadableStream({
    async start(out) {
      const send = (x: unknown) => { if (!stop.signal.aborted) out.enqueue(enc.encode(JSON.stringify(x) + "\n")); };
      try { send({ done: await turn((text) => send({ text }), stop.signal) }); }
      catch (e) { if (!stop.signal.aborted) send(await failed(e).json()); }
      if (!stop.signal.aborted) out.close();
    },
    cancel() { stop.abort(); },
  }), { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-content-type-options": "nosniff" } });
}
