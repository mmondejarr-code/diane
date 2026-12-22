import assert from "node:assert/strict";
import type { Entry } from "../src/lib/db";
import { findPatterns } from "../src/lib/findings";
import { natalChart, skyAt } from "../src/lib/sky";

// Made-up diaries, always the same ones. Nobody's real words or birth.
let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const some = (xs: string[], n: number) => { const c = [...xs], out: string[] = []; while (out.length < n && c.length) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return out; };
const chart = natalChart(new Date("1990-01-01T12:00:00Z"), 0, 0, true);
const NOW = Date.parse("2026-06-01T12:00:00Z");
const skies = Array.from({ length: 700 }, () => { const d = new Date(NOW - rnd() * 300 * 864e5); d.setHours(Math.floor(rnd() * 24), Math.floor(rnd() * 60)); return { at: d.toISOString(), sky: skyAt(d) }; });
const THEMES = ["work", "mother", "money", "creativity", "friends", "health", "rest", "family", "home", "future"], PEOPLE = ["ana", "luis", "boss"];
const PLACES = ["office", "home", "beach"], BODY = ["jaw", "headache", "slept badly"], SYMBOLS = ["water", "house", "teeth falling", "train", "dog"];

function diary(n: number, plant?: (e: Entry) => void): Entry[] {
  return some(skies.map((_, i) => String(i)), n).map((i, k) => {
    const dream = rnd() < 0.3, { at, sky } = skies[+i];
    const e: Entry = { id: "e" + k, created_at: at, kind: dream ? "dream" : "day", text: "x", sky,
      signals: { mood: Math.floor(rnd() * 5) - 2, energy: Math.floor(rnd() * 5) - 2, themes: some(THEMES, 1 + Math.floor(rnd() * 3)), people: some(PEOPLE, Math.floor(rnd() * 2)), places: some(PLACES, Math.floor(rnd() * 2)),
        body: dream ? [] : some(BODY, Math.floor(rnd() * 2)), symbols: dream ? some(SYMBOLS, 1 + Math.floor(rnd() * 2)) : [], language: "en" } };
    plant?.(e); return e;
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
}
const all = (e: Entry[]) => { const f = findPatterns(e, chart); return [...f.waking, ...f.dream, ...f.bridge]; };

// 1. Diaries written at random: hardly any may claim something.
const RUNS = 60;
let some2 = 0, maybe = 0, bridge = 0;
for (let i = 0; i < RUNS; i++) { const ps = all(diary(150)); if (ps.some((p) => p.strength >= 2)) some2++; if (ps.some((p) => p.strength >= 1)) maybe++; if (ps.some((p) => p.kind === "bridge")) bridge++; }
console.log(`random diaries with Some/Strong: ${some2} of ${RUNS}; with even a Maybe: ${maybe}; with a bridge: ${bridge}`);
assert.ok(some2 <= RUNS * 0.1, "random diaries must almost never show Some or Strong");
assert.ok(maybe <= RUNS * 0.35, "random diaries should seldom show even a Maybe");

// 2. A real pattern is still found: work three times in four at the full moon, one in five otherwise.
let found = 0;
for (let i = 0; i < 20; i++) {
  const ps = all(diary(150, (e) => { if (e.kind === "dream") return; const s = e.signals!, full = Math.abs(e.sky.moonPhase - 180) < 45; s.themes = s.themes.filter((x) => x !== "work"); if (rnd() < (full ? 0.75 : 0.2)) s.themes.push("work"); }));
  if (ps.find((p) => p.id === "waking:work")?.findings.some((f) => f.variable === "moon" && f.strength >= 2)) found++;
}
console.log(`planted pattern found: ${found} of 20`);
assert.ok(found >= 15, "a strong real pattern must be found");

// 3. Every id is its own, even when the same word is a theme and a place, or carries a slash.
const ids = all(diary(150, (e) => { if (rnd() < 0.5) { e.signals!.themes = ["home", "work/life"]; e.signals!.places = ["home"]; } })).map((p) => p.id);
assert.equal(new Set(ids).size, ids.length);
assert.ok(ids.includes("waking:home") && ids.includes("waking:work/life"));

// 4. Fast enough for a long journal with a wide vocabulary.
const long = diary(600, (e) => { e.signals!.themes.push("t" + Math.floor(rnd() * 60)); });
const t0 = performance.now(); findPatterns(long, chart); const first = performance.now() - t0;
const t1 = performance.now(); findPatterns([...long], chart); console.log(`600 entries: ${Math.round(first)} ms, then ${Math.round(performance.now() - t1)} ms`);
console.log("findings: ok");
