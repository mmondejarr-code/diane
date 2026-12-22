// Diane's counting, done here in the app, not by Claude. Claude only names and phrases what this finds.
// Three kinds of pattern, never mixed: waking (day entries against your other days), dreams (against your other
// dreams), and bridges (a day thing followed by a dream thing within two days, against your dreams in general).
// For each pattern, every sky and calendar variable is checked: how often it shows up in one condition against
// the rest, with a one-sided Fisher test. Hundreds of such pairs are tested, and among hundreds some always look
// special by luck, so the bar rises with how many were tried (Benjamini–Hochberg). test/findings.test.ts keeps this
// honest: diaries written at random must come out with almost nothing to say.
import type { Entry } from "./db";
import { SIGNS, longitude, transitsTo, type Chart, type Transit } from "./sky";
import { wordsFor } from "./words";
import { aspect, planet, t } from "./i18n";

export type Kind = "waking" | "dream" | "bridge";
export type Strength = 3 | 2 | 1 | 0; // ●●● Strong, ●●○ Some, ●○○ Maybe, ○○○ Not enough yet

export interface Finding {
  variable: "moon" | "element" | "retrograde" | "transit" | "eclipse" | "return" | "lunar" | "weekday" | "time" | "season" | "year";
  label: string;     // the condition, in the user's language: "around the full moon"
  hits: number;      // entries with the pattern under the condition
  of: number;        // entries under the condition
  restHits: number;  // with the pattern otherwise
  restOf: number;
  p: number;
  q: number;         // of everything reported at least this surprising, the share expected to be luck
  strength: Strength;
  text: string;      // "6 of 9 entries around the full moon, against 3 of 20 the rest of the time"
}
export interface Pattern {
  id: string;        // stable: kind + topic
  kind: Kind;
  topic: string;     // as Diane noted it, in English ("work", "water", "low mood")
  shown: string;     // for the screen
  count: number;     // entries with it
  pool: number;      // entries it was counted among
  trend: "growing" | "fading" | "steady";
  strength: Strength;
  findings: Finding[];  // strongest first; the ones worth saying
  evidence: string[];   // entry ids
}

// ---------- the test ----------
const lf = (() => { const c = [0]; return (n: number) => { for (let i = c.length; i <= n; i++) c[i] = c[i - 1] + Math.log(i); return c[n]; }; })();
const choose = (n: number, k: number) => lf(n) - lf(k) - lf(n - k);
// P(X >= k) when drawing n of N with K marked: how surprising this many hits in the condition would be by chance.
function fisher(N: number, K: number, n: number, k: number) {
  let p = 0;
  for (let x = k; x <= Math.min(n, K); x++) p += Math.exp(choose(K, x) + choose(N - K, n - x) - choose(N, n));
  return Math.min(1, p);
}
const rate = (q: number, hits: number, lift: number): Strength =>
  hits >= 5 && q < 0.01 && lift >= 1.5 ? 3 : hits >= 4 && q < 0.1 && lift >= 1.4 ? 2 : hits >= 3 && q < 0.25 && lift >= 1.3 ? 1 : 0;

interface Test { k: number; n: number; K: number; N: number; p: number; q: number; lift: number }
function weigh(N: number, K: number, n: number, k: number): Test {
  return { k, n, K, N, p: fisher(N, K, n, k), q: 1, lift: (k / n) / Math.max((K - k) / (N - n), 0.5 / (N - n)) };
}
// Benjamini–Hochberg. A pair too small to ever be surprising, however it came out, was never really a try and isn't counted.
function correct(tests: Test[]) {
  const real = tests.filter((x) => fisher(x.N, x.K, x.n, Math.min(x.n, x.K)) < 0.002).sort((a, b) => a.p - b.p);
  let q = 1;
  for (let i = real.length - 1; i >= 0; i--) { q = Math.min(q, (real[i].p * real.length) / (i + 1)); real[i].q = q; }
}
export const DOTS = ["○○○", "●○○", "●●○", "●●●"];
export const strengthWord = (s: Strength) => [t("Not enough yet", "Aún no alcanza"), t("Maybe", "Tal vez"), t("Some", "Algo"), t("Strong", "Fuerte")][s];

// ---------- the conditions ----------
const quarter = (deg: number) => (deg < 45 || deg >= 315 ? 0 : deg < 135 ? 1 : deg < 225 ? 2 : 3);
const QUARTER = () => [t("around the new moon", "cerca de la luna nueva"), t("while the moon waxes", "con la luna creciente"), t("around the full moon", "cerca de la luna llena"), t("while the moon wanes", "con la luna menguante")];
const ELEMENT = () => [t("with the Moon in fire signs", "con la Luna en signos de fuego"), t("with the Moon in earth signs", "con la Luna en signos de tierra"), t("with the Moon in air signs", "con la Luna en signos de aire"), t("with the Moon in water signs", "con la Luna en signos de agua")];
const SLOW = ["Saturn", "Jupiter", "Uranus", "Neptune", "Pluto"];
const SEASON = () => [t("in Dec–Feb", "en dic–feb"), t("in Mar–May", "en mar–may"), t("in Jun–Aug", "en jun–ago"), t("in Sep–Nov", "en sep–nov")];
const timeOf = (h: number) => (h < 5 ? 3 : h < 11 ? 0 : h < 17 ? 1 : 2);
const TIME = () => [t("in the morning", "en la mañana"), t("in the afternoon", "en la tarde"), t("in the evening", "en la noche"), t("after midnight", "de madrugada")];
const DAYS = () => t("Sundays Mondays Tuesdays Wednesdays Thursdays Fridays Saturdays", "domingos lunes martes miércoles jueves viernes sábados").split(" ");

// Each condition: a name, and which category an entry falls in (or null when it doesn't apply).
const near = (a: number, b: number, orb: number) => Math.abs(((a - b + 540) % 360) - 180) <= orb;
const lon = (() => { const memo = new Map<string, number>(); return (p: "Moon" | "Jupiter" | "Saturn", iso: string) => {
  const k = p + iso; if (!memo.has(k)) memo.set(k, longitude(p, new Date(iso))); return memo.get(k)!; }; })();

// Transits are worked out from the chart as it is now, so correcting your birth details corrects the count too.
const transitMemo = new Map<string, Transit[]>();
function transitsOf(e: Entry, chart?: Chart | null): Transit[] {
  if (!chart) return [];
  const k = chart.utc + (chart.asc ?? "") + e.created_at;
  let x = transitMemo.get(k); if (!x) transitMemo.set(k, x = transitsTo(chart, new Date(e.created_at)));
  return x;
}

// Slow skies last for weeks: a single stretch of them is a season of your life as much as a sky.
const SLOW_SKY = new Set<Finding["variable"]>(["retrograde", "transit", "eclipse"]);
interface Condition { variable: Finding["variable"]; label: string; test: (e: Entry) => boolean; note?: string }
function conditions(pool: Entry[], chart?: Chart | null): Condition[] {
  const out: Condition[] = [];
  const tr = new Map(pool.map((e) => [e, transitsOf(e, chart)]));
  const q = QUARTER();
  q.forEach((label, i) => out.push({ variable: "moon", label, test: (e) => quarter(e.sky.moonPhase) === i }));
  ELEMENT().forEach((label, i) => out.push({ variable: "element", label, test: (e) => SIGNS.indexOf(e.sky.moonSign) % 4 === i }));
  for (const p of ["Mercury", "Venus", "Mars"]) if (pool.some((e) => e.sky.retrograde.includes(p)))
    out.push({ variable: "retrograde", label: t(`with ${p} retrograde`, `con ${planet(p)} retrógrado`), test: (e) => e.sky.retrograde.includes(p) });
  for (const p of SLOW) if (pool.some((e) => tr.get(e)!.some((x) => x.planet === p)))
    out.push({ variable: "transit", label: t(`with ${p} touching your chart`, `con ${planet(p)} tocando tu carta`), test: (e) => tr.get(e)!.some((x) => x.planet === p) });
  // Exact transits to your chart ("Saturn square your Sun"), counted only when at least three entries fall under one.
  const combos = new Map<string, number>();
  for (const e of pool) for (const x of tr.get(e)!) if (["Mars", ...SLOW].includes(x.planet)) { const k = `${x.planet}|${x.aspect}|${x.natal}`; combos.set(k, (combos.get(k) ?? 0) + 1); }
  for (const [k, n] of combos) if (n >= 5) {
    const [pl, asp, nat] = k.split("|");
    out.push({ variable: "transit", label: t(`with ${pl} ${asp} your ${nat}`, `con ${planet(pl)} ${aspect(asp)} tu ${planet(nat)}`), test: (e) => tr.get(e)!.some((x) => x.planet === pl && x.aspect === asp && x.natal === nat) });
  }
  if (pool.some((e) => e.sky.eclipse)) out.push({ variable: "eclipse", label: t("within three days of an eclipse", "a tres días o menos de un eclipse"), test: (e) => !!e.sky.eclipse });
  // Returns and crossings, from the birth chart. A Saturn return lasts about two years, so it also just means that stretch of time.
  const natal = (n: string) => chart?.planets.find((x) => x.name === n)?.lon;
  const sat = natal("Saturn"), jup = natal("Jupiter"), moon = chart?.timeKnown ? natal("Moon") : undefined, sun = natal("Sun");
  if (sat != null) out.push({ variable: "return", label: t("during your Saturn return", "durante tu retorno de Saturno"), note: t("it lasts about two years", "dura unos dos años"), test: (e) => near(lon("Saturn", e.created_at), sat, 10) });
  if (jup != null) out.push({ variable: "return", label: t("during your Jupiter return", "durante tu retorno de Júpiter"), note: t("it lasts about a year", "dura alrededor de un año"), test: (e) => near(lon("Jupiter", e.created_at), jup, 10) });
  if (moon != null) out.push({ variable: "lunar", label: t("on your lunar return days", "en los días de tu retorno lunar"), test: (e) => near(lon("Moon", e.created_at), moon, 13) });
  if (sun != null) out.push({ variable: "lunar", label: t("when the Moon crosses your Sun", "cuando la Luna cruza tu Sol"), test: (e) => near(lon("Moon", e.created_at), sun, 13) });
  for (let d = 0; d < 7; d++) out.push({ variable: "weekday", label: t(`on ${DAYS()[d]}`, `los ${DAYS()[d]}`), test: (e) => new Date(e.created_at).getDay() === d });
  TIME().forEach((label, i) => out.push({ variable: "time", label, test: (e) => timeOf(new Date(e.created_at).getHours()) === i }));
  SEASON().forEach((label, i) => out.push({ variable: "season", label, test: (e) => Math.floor(((new Date(e.created_at).getMonth() + 1) % 12) / 3) === i }));
  const years = [...new Set(pool.map((e) => new Date(e.created_at).getFullYear()))];
  if (years.length > 1) for (const y of years) out.push({ variable: "year", label: t(`in ${y}`, `en ${y}`), test: (e) => new Date(e.created_at).getFullYear() === y });
  return out;
}

// One pool (your days, or your dreams), with every condition and topic already answered for every entry.
interface Pool { list: Entry[]; conds: Condition[]; in: Uint8Array[]; dream: boolean }
const makePool = (list: Entry[], dream: boolean, chart?: Chart | null): Pool => {
  const conds = conditions(list, chart);
  return { list, conds, in: conds.map((c) => Uint8Array.from(list, (e) => +c.test(e))), dream };
};
const sum = (a: Uint8Array) => { let n = 0; for (const x of a) n += x; return n; };
// `skip` leaves out the entries of one condition.
function compare(has: Uint8Array, cond: Uint8Array, skip?: Uint8Array): Test | null {
  let N = 0, K = 0, n = 0, k = 0;
  for (let i = 0; i < has.length; i++) { if (skip?.[i]) continue; N++; K += has[i]; if (cond[i]) { n++; k += has[i]; } }
  return n < 3 || n === N ? null : weigh(N, K, n, k);
}
// Did it happen in at least two separate stretches of time?
function twoSpells(pool: Pool, has: Uint8Array, cond: Uint8Array) {
  let last = NaN;
  for (let i = 0; i < has.length; i++) if (has[i] && cond[i]) { const at = +new Date(pool.list[i].created_at); if (Math.abs(at - last) > 45 * 864e5) return true; last = at; }
  return false;
}

function findingsFor(pool: Pool, has: Uint8Array, tests: (Test | null)[]): Finding[] {
  const tested = tests.map((r, i) => ({ i, c: pool.conds[i], r: r!, strength: r ? rate(r.q, r.k, r.lift) : 0 as Strength }))
    .map((x) => (x.strength > 1 && SLOW_SKY.has(x.c.variable) && !twoSpells(pool, has, pool.in[x.i]) ? { ...x, strength: 1 as Strength } : x))
    .filter((x) => x.strength > 0).sort((a, b) => b.strength - a.strength || a.r.p - b.r.p);
  // The strongest condition stands as it is. Every other one must still show up among the entries outside it,
  // so a condition that merely overlaps the strongest (the same weeks, the same moon) doesn't count twice.
  const top = tested[0], out: Finding[] = [], seen = new Set<string>();
  for (const { i, c, r, strength } of tested) {
    if (seen.has(c.variable)) continue;
    if (i !== top.i) { const again = compare(has, pool.in[i], pool.in[top.i]); if (!again || again.k < 3 || again.p > 0.05) continue; }
    seen.add(c.variable);
    const rest = r.K - r.k, restOf = r.N - r.n;
    out.push({ variable: c.variable, label: c.label, hits: r.k, of: r.n, restHits: rest, restOf, p: r.p, q: r.q, strength,
      text: (pool.dream ? t(`${r.k} of ${r.n} dreams ${c.label}, against ${rest} of ${restOf} the rest of the time`, `${r.k} de ${r.n} sueños ${c.label}, contra ${rest} de ${restOf} el resto del tiempo`)
        : t(`${r.k} of ${r.n} entries ${c.label}, against ${rest} of ${restOf} the rest of the time`, `${r.k} de ${r.n} entradas ${c.label}, contra ${rest} de ${restOf} el resto del tiempo`))
        + (c.note ? t(` (${c.note}, so this is also just that stretch of your life)`, ` (${c.note}, así que también es simplemente esa etapa de tu vida)`) : "") });
  }
  return out;
}

// ---------- what can be a pattern ----------
const norm = (s: string) => s.trim().toLowerCase();
type Topic = { topic: string; shown: string; has: (e: Entry) => boolean };
const MOODS = ["dark dreams", "low mood", "good mood", "drained", "wired"];
function topics(pool: Entry[], dream: boolean, say: (w: string) => string): Topic[] {
  // The same word noted as a theme and as a place ("home") is one topic, so each has an id of its own.
  const seen = new Map<string, Set<Entry>>();
  const fields = dream ? (["symbols", "themes", "people", "places"] as const) : (["themes", "people", "places", "body"] as const);
  for (const e of pool) if (e.signals) for (const f of fields) for (const raw of e.signals[f] ?? []) {
    const v = norm(raw); if (!v || MOODS.includes(v)) continue;
    let in_ = seen.get(v); if (!in_) seen.set(v, in_ = new Set()); in_.add(e);
  }
  // Something in nearly every entry is the background, not a pattern.
  const out: Topic[] = [...seen].filter(([, es]) => es.size >= 3 && es.size <= pool.length * 0.8).map(([v, es]) => {
    const w = say(v);
    return { topic: v, shown: w[0].toUpperCase() + w.slice(1), has: (e: Entry) => es.has(e) };
  });
  // Mood and energy, as Diane noted them. A dream's mood is the dream's, never counted as yours.
  out.push(dream
    ? { topic: "dark dreams", shown: t("dark dreams", "sueños oscuros"), has: (e) => (e.signals?.mood ?? 0) <= -1 }
    : { topic: "low mood", shown: t("low days", "días bajos"), has: (e) => (e.signals?.mood ?? 0) <= -1 });
  if (!dream) {
    out.push({ topic: "good mood", shown: t("good days", "días buenos"), has: (e) => (e.signals?.mood ?? 0) >= 1 });
    out.push({ topic: "drained", shown: t("drained days", "días sin energía"), has: (e) => (e.signals?.energy ?? 0) <= -1 });
    out.push({ topic: "wired", shown: t("wired days", "días acelerados"), has: (e) => (e.signals?.energy ?? 0) >= 2 });
  }
  return out;
}

function trend(pool: Entry[], has: (e: Entry) => boolean): Pattern["trend"] {
  const cut = Date.now() - 30 * 864e5;
  const recent = pool.filter((e) => +new Date(e.created_at) >= cut), older = pool.filter((e) => +new Date(e.created_at) < cut);
  if (recent.length < 4 || older.length < 4) return "steady";
  const a = recent.filter(has).length / recent.length, b = older.filter(has).length / older.length;
  return a > b * 1.4 && a - b > 0.1 ? "growing" : a < b / 1.4 && b - a > 0.1 ? "fading" : "steady";
}

// Everything one pool has to say. The correction covers every topic against every condition at once.
function patternsIn(kind: "waking" | "dream", pool: Pool, tps: Topic[], n: number): Pattern[] {
  const rows = tps.map((tp) => ({ tp, has: Uint8Array.from(pool.list, (e) => +tp.has(e)) })).filter((x) => sum(x.has) >= 3)
    .map((x) => ({ ...x, tests: pool.in.map((c) => compare(x.has, c)) }));
  correct(rows.flatMap((x) => x.tests.filter((r): r is Test => !!r)));
  return rows.map(({ tp, has, tests }): Pattern => {
    const findings = findingsFor(pool, has, tests), ev = pool.list.filter((_, i) => has[i]);
    return { id: kind + ":" + tp.topic, kind, topic: tp.topic, shown: tp.shown, count: ev.length, pool: pool.list.length, trend: trend(pool.list, tp.has),
      strength: findings[0]?.strength ?? 0, findings, evidence: ev.map((e) => e.id) };
  }).filter((p) => p.count >= 4 || p.strength > 0).sort((a, b) => b.strength - a.strength || b.count - a.count).slice(0, n);
}

// Bridges: did a dream with B follow, within two days, a day with A? Against how often B shows up in dreams at all.
function bridges(days: Entry[], dreams: Entry[], A: Topic[], B: Topic[]): Pattern[] {
  if (dreams.length < 6) return [];
  const at = days.map((e) => +new Date(e.created_at));
  const before = dreams.map((d) => { const x = +new Date(d.created_at); return days.filter((_, i) => x - at[i] > 0 && x - at[i] < 2 * 864e5); });
  const hasB = B.map((b) => Uint8Array.from(dreams, (d) => +b.has(d))), N = dreams.length;
  const rows: { a: Topic; b: Topic; after: Uint8Array; hb: Uint8Array; r: Test }[] = [];
  for (const a of A) {
    const after = Uint8Array.from(before, (ds) => +ds.some(a.has)), n = sum(after);
    if (n < 3 || n === N) continue;
    B.forEach((b, i) => { const r = compare(hasB[i], after); if (r && r.K >= 3) rows.push({ a, b, after, hb: hasB[i], r }); });
  }
  correct(rows.map((x) => x.r));
  const out: Pattern[] = [];
  for (const { a, b, after, hb, r } of rows) {
    const strength = rate(r.q, r.k, r.lift); if (!strength) continue;
    const { k, n, K } = r, label = t(`after days with ${a.shown}`, `después de días con ${a.shown}`);
    out.push({ id: `bridge:${a.topic}>${b.topic}`, kind: "bridge", topic: `${a.topic} → ${b.topic}`, shown: t(`${a.shown}, then ${b.shown} in dreams`, `${a.shown}, y luego ${b.shown} en sueños`),
      count: k, pool: N, trend: "steady", strength,
      findings: [{ variable: "time", label, hits: k, of: n, restHits: K - k, restOf: N - n, p: r.p, q: r.q, strength,
        text: t(`${b.shown} in ${k} of ${n} dreams ${label}, against ${K - k} of ${N - n} other dreams`, `${b.shown} en ${k} de ${n} sueños ${label}, contra ${K - k} de ${N - n} otros sueños`) }],
      evidence: dreams.filter((_, i) => after[i] && hb[i]).map((e) => e.id) });
  }
  // A bridge that mostly repeats a stronger one (the same dreams after overlapping days) is its echo, not news.
  const kept: Pattern[] = [];
  for (const b of out.sort((x, y) => x.findings[0].p - y.findings[0].p)) {
    const dupe = kept.some((k) => k.topic.split(" → ")[1] === b.topic.split(" → ")[1] && b.evidence.filter((id) => k.evidence.includes(id)).length >= b.evidence.length * 0.6);
    if (!dupe) kept.push(b);
  }
  return kept.slice(0, 3);
}

// Everything, ranked: the strongest findings first, then the most frequent. A few of each kind.
// The last answer is kept, so Today and Patterns don't count the same entries twice.
let lastAsk: { entries: Entry[]; chart?: Chart | null; out: Record<Kind, Pattern[]> } | null = null;
export function findPatterns(entries: Entry[], chart?: Chart | null): Record<Kind, Pattern[]> {
  if (lastAsk && lastAsk.entries === entries && lastAsk.chart === chart) return lastAsk.out;
  const say = wordsFor(entries);
  const days = entries.filter((e) => e.kind !== "dream" && e.signals), dreams = entries.filter((e) => e.kind === "dream" && e.signals);
  const A = topics(days, false, say), B = topics(dreams, true, say);
  const out = {
    waking: days.length >= 8 ? patternsIn("waking", makePool(days, false, chart), A, 6) : [],
    dream: dreams.length >= 6 ? patternsIn("dream", makePool(dreams, true, chart), B, 4) : [],
    bridge: bridges(days, dreams, A, B),
  };
  lastAsk = { entries, chart, out };
  return out;
}

// "This moon, so far": what's come up most since the last new moon.
export function thisMoon(entries: Entry[], since: Date) {
  const say = wordsFor(entries);
  const now = entries.filter((e) => new Date(e.created_at) >= since);
  const count = new Map<string, number>(), ever = new Map<string, number>();
  for (const e of entries) for (const v of new Set([...(e.signals?.themes ?? []), ...(e.signals?.symbols ?? [])].map(norm))) ever.set(v, (ever.get(v) ?? 0) + 1);
  for (const e of now) for (const v of new Set([...(e.signals?.themes ?? []), ...(e.signals?.symbols ?? [])].map(norm))) count.set(v, (count.get(v) ?? 0) + 1);
  // Words in most of everything you've written are the background, not news.
  for (const [k] of count) if ((ever.get(k) ?? 0) > entries.length * 0.4) count.delete(k);
  return { n: now.length, dreams: now.filter((e) => e.kind === "dream").length, top: [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => say(k)) };
}

