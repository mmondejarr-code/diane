// Diane's counting, done here in the app, not by Claude. Claude only names and phrases what this finds.
// Three kinds of pattern, never mixed: waking (day entries against your other days), dreams (against your other
// dreams), and bridges (a day thing followed by a dream thing within two days, against your dreams in general).
// For each pattern, every sky and calendar variable is checked: how often it shows up in one condition against
// the rest, with a one-sided Fisher test, so a coincidence in a small sample doesn't read as a finding.
import type { Entry } from "./db";
import { SIGNS, longitude, type Chart } from "./sky";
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
// Many conditions are tested for each pattern, so the bar is high.
const rate = (p: number, hits: number, lift: number): Strength =>
  hits >= 5 && p < 0.001 && lift >= 1.5 ? 3 : hits >= 4 && p < 0.004 && lift >= 1.4 ? 2 : hits >= 3 && p < 0.03 && lift >= 1.3 ? 1 : 0;
export const DOTS = ["○○○", "●○○", "●●○", "●●●"];
export const strengthWord = (s: Strength) => [t("Not enough yet", "Aún no alcanza"), t("Maybe", "Tal vez"), t("Some", "Algo"), t("Strong", "Fuerte")][s];

// ---------- the conditions ----------
const quarter = (deg: number) => (deg < 45 || deg >= 315 ? 0 : deg < 135 ? 1 : deg < 225 ? 2 : 3);
const QUARTER = () => [t("around the new moon", "cerca de la luna nueva"), t("while the moon waxes", "con la luna creciente"), t("around the full moon", "cerca de la luna llena"), t("while the moon wanes", "con la luna menguante")];
const ELEMENT = () => [t("with the Moon in fire signs", "con la Luna en signos de fuego"), t("with the Moon in earth signs", "con la Luna en signos de tierra"), t("with the Moon in air signs", "con la Luna en signos de aire"), t("with the Moon in water signs", "con la Luna en signos de agua")];
const SLOW = ["Saturn", "Jupiter", "Uranus", "Neptune", "Pluto"];
const SEASON = () => [t("in Dec–Feb", "en dic–feb"), t("in Mar–May", "en mar–may"), t("in Jun–Aug", "en jun–ago"), t("in Sep–Nov", "en sep–nov")];
const timeOf = (h: number) => (h < 5 ? 3 : h < 11 ? 0 : h < 17 ? 1 : h < 22 ? 2 : 3);
const TIME = () => [t("in the morning", "en la mañana"), t("in the afternoon", "en la tarde"), t("in the evening", "en la noche"), t("late at night", "de madrugada")];
const dayName = (d: number) => new Date(2024, 0, 7 + d).toLocaleDateString(t("en-US", "es-MX"), { weekday: "long" });

// Each condition: a name, and which category an entry falls in (or null when it doesn't apply).
const near = (a: number, b: number, orb: number) => Math.abs(((a - b + 540) % 360) - 180) <= orb;
const lon = (() => { const memo = new Map<string, number>(); return (p: "Moon" | "Jupiter" | "Saturn", iso: string) => {
  const k = p + iso; if (!memo.has(k)) memo.set(k, longitude(p, new Date(iso))); return memo.get(k)!; }; })();

function conditions(pool: Entry[], chart?: Chart | null) {
  const out: { variable: Finding["variable"]; label: string; test: (e: Entry) => boolean; note?: boolean }[] = [];
  const q = QUARTER();
  q.forEach((label, i) => out.push({ variable: "moon", label, test: (e) => quarter(e.sky.moonPhase) === i }));
  ELEMENT().forEach((label, i) => out.push({ variable: "element", label, test: (e) => SIGNS.indexOf(e.sky.moonSign) % 4 === i }));
  for (const p of ["Mercury", "Venus", "Mars"]) if (pool.some((e) => e.sky.retrograde.includes(p)))
    out.push({ variable: "retrograde", label: t(`with ${p} retrograde`, `con ${planet(p)} retrógrado`), test: (e) => e.sky.retrograde.includes(p) });
  for (const p of SLOW) if (pool.some((e) => e.sky.transits?.some((x) => x.planet === p)))
    out.push({ variable: "transit", label: t(`with ${p} touching your chart`, `con ${planet(p)} tocando tu carta`), test: (e) => !!e.sky.transits?.some((x) => x.planet === p) });
  // Exact transits to your chart ("Saturn square your Sun"), counted only when at least three entries fall under one.
  const combos = new Map<string, number>();
  for (const e of pool) for (const x of e.sky.transits ?? []) if (["Mars", ...SLOW].includes(x.planet)) { const k = `${x.planet}|${x.aspect}|${x.natal}`; combos.set(k, (combos.get(k) ?? 0) + 1); }
  for (const [k, n] of combos) if (n >= 5) {
    const [pl, asp, nat] = k.split("|");
    out.push({ variable: "transit", label: t(`with ${pl} ${asp} your ${nat}`, `con ${planet(pl)} ${aspect(asp)} tu ${planet(nat)}`), test: (e) => !!e.sky.transits?.some((x) => x.planet === pl && x.aspect === asp && x.natal === nat) });
  }
  if (pool.some((e) => e.sky.eclipse)) out.push({ variable: "eclipse", label: t("within three days of an eclipse", "a tres días o menos de un eclipse"), test: (e) => !!e.sky.eclipse });
  // Returns and crossings, from the birth chart. A Saturn return lasts about two years, so it also just means that stretch of time.
  const natal = (n: string) => chart?.planets.find((x) => x.name === n)?.lon;
  const sat = natal("Saturn"), jup = natal("Jupiter"), moon = natal("Moon"), sun = natal("Sun");
  if (sat != null) out.push({ variable: "return", label: t("during your Saturn return", "durante tu retorno de Saturno"), note: true, test: (e) => near(lon("Saturn", e.created_at), sat, 10) });
  if (jup != null) out.push({ variable: "return", label: t("during your Jupiter return", "durante tu retorno de Júpiter"), note: true, test: (e) => near(lon("Jupiter", e.created_at), jup, 10) });
  if (moon != null) out.push({ variable: "lunar", label: t("on your lunar return days", "en los días de tu retorno lunar"), test: (e) => near(lon("Moon", e.created_at), moon, 13) });
  if (sun != null) out.push({ variable: "lunar", label: t("when the Moon crosses your Sun", "cuando la Luna cruza tu Sol"), test: (e) => near(lon("Moon", e.created_at), sun, 13) });
  for (let d = 0; d < 7; d++) out.push({ variable: "weekday", label: t(`on ${dayName(d)}s`, `los ${dayName(d)}`), test: (e) => new Date(e.created_at).getDay() === d });
  TIME().forEach((label, i) => out.push({ variable: "time", label, test: (e) => timeOf(new Date(e.created_at).getHours()) === i }));
  SEASON().forEach((label, i) => out.push({ variable: "season", label, test: (e) => Math.floor(((new Date(e.created_at).getMonth() + 1) % 12) / 3) === i }));
  const years = [...new Set(pool.map((e) => new Date(e.created_at).getFullYear()))];
  if (years.length > 1) for (const y of years) out.push({ variable: "year", label: t(`in ${y}`, `en ${y}`), test: (e) => new Date(e.created_at).getFullYear() === y });
  return out;
}

function test(pool: Entry[], has: (e: Entry) => boolean, c: { label: string; test: (e: Entry) => boolean }) {
  const N = pool.length, K = pool.filter(has).length;
  const inC = pool.filter(c.test), n = inC.length;
  if (n < 3 || n === N) return null;
  const k = inC.filter(has).length, restHits = K - k, restOf = N - n;
  const lift = (k / n) / Math.max(restHits / restOf, 0.5 / restOf);
  const p = fisher(N, K, n, k);
  return { k, n, restHits, restOf, p, strength: rate(p, k, lift) };
}

function findingsFor(pool: Entry[], has: (e: Entry) => boolean, chart?: Chart | null): Finding[] {
  const tested = conditions(pool, chart).map((c) => ({ c, r: test(pool, has, c) }))
    .filter((x) => x.r && x.r.strength > 0).sort((a, b) => b.r!.strength - a.r!.strength || a.r!.p - b.r!.p);
  // The strongest condition stands as it is. Every other one must still show up among the entries outside it,
  // so a condition that merely overlaps the strongest (the same weeks, the same moon) doesn't count twice.
  const top = tested[0]?.c;
  const out: Finding[] = [], seen = new Set<string>();
  for (const { c, r } of tested) {
    if (seen.has(c.variable)) continue;
    let strength = r!.strength;
    if (c !== top && top) { const again = test(pool.filter((e) => !top.test(e)), has, c); strength = Math.min(strength, again?.strength ?? 0) as Strength; }
    if (!strength) continue;
    seen.add(c.variable);
    out.push({ variable: c.variable, label: c.label, hits: r!.k, of: r!.n, restHits: r!.restHits, restOf: r!.restOf, p: r!.p, strength,
      text: t(`${r!.k} of ${r!.n} entries ${c.label}, against ${r!.restHits} of ${r!.restOf} the rest of the time`, `${r!.k} de ${r!.n} entradas ${c.label}, contra ${r!.restHits} de ${r!.restOf} el resto del tiempo`)
        + (c.note ? t(" (it lasts about two years, so this is also just that stretch of your life)", " (dura unos dos años, así que también es simplemente esa etapa de tu vida)") : "") });
  }
  return out.sort((a, b) => b.strength - a.strength || a.p - b.p);
}

// ---------- what can be a pattern ----------
const norm = (s: string) => s.trim().toLowerCase();
type Topic = { topic: string; shown: string; has: (e: Entry) => boolean };
function topics(pool: Entry[], dream: boolean): Topic[] {
  const seen = new Map<string, number>();
  const fields = dream ? (["symbols", "themes", "people", "places"] as const) : (["themes", "people", "places", "body"] as const);
  for (const e of pool) if (e.signals) for (const f of fields) for (const v of new Set(e.signals[f].map(norm))) seen.set(f + ":" + v, (seen.get(f + ":" + v) ?? 0) + 1);
  // Something in nearly every entry is the background, not a pattern.
  const out: Topic[] = [...seen].filter(([, n]) => n >= 3 && n <= pool.length * 0.8).map(([k]) => {
    const [f, v] = k.split(":") as [typeof fields[number], string];
    return { topic: v, shown: v[0].toUpperCase() + v.slice(1), has: (e: Entry) => !!e.signals?.[f].some((x) => norm(x) === v) };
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

function build(kind: Kind, pool: Entry[], tp: Topic, chart?: Chart | null): Pattern | null {
  const ev = pool.filter(tp.has);
  if (ev.length < 3) return null;
  const findings = findingsFor(pool, tp.has, chart);
  return { id: kind + ":" + tp.topic, kind, topic: tp.topic, shown: tp.shown, count: ev.length, pool: pool.length, trend: trend(pool, tp.has),
    strength: (findings[0]?.strength ?? 0) as Strength, findings, evidence: ev.map((e) => e.id) };
}

// Bridges: did a dream with B follow, within two days, a day with A? Against how often B shows up in dreams at all.
function bridges(days: Entry[], dreams: Entry[]): Pattern[] {
  const out: Pattern[] = [];
  if (dreams.length < 6) return out;
  const A = topics(days, false), B = topics(dreams, true);
  for (const a of A) for (const b of B) {
    const after = dreams.filter((d) => days.some((x) => a.has(x) && +new Date(d.created_at) - +new Date(x.created_at) > 0 && +new Date(d.created_at) - +new Date(x.created_at) < 2 * 864e5));
    const n = after.length, k = after.filter(b.has).length, K = dreams.filter(b.has).length, N = dreams.length;
    if (n < 3 || k < 3 || n === N) continue;
    const lift = (k / n) / Math.max((K - k) / (N - n), 0.5 / (N - n)), p = fisher(N, K, n, k), strength = rate(p, k, lift);
    if (!strength) continue;
    const label = t(`after days with ${a.shown}`, `después de días con ${a.shown}`);
    out.push({ id: `bridge:${a.topic}>${b.topic}`, kind: "bridge", topic: `${a.topic} → ${b.topic}`, shown: t(`${a.shown}, then ${b.shown} in dreams`, `${a.shown}, y luego ${b.shown} en sueños`),
      count: k, pool: N, trend: "steady", strength,
      findings: [{ variable: "time", label, hits: k, of: n, restHits: K - k, restOf: N - n, p, strength,
        text: t(`${b.shown} in ${k} of ${n} dreams ${label}, against ${K - k} of ${N - n} other dreams`, `${b.shown} en ${k} de ${n} sueños ${label}, contra ${K - k} de ${N - n} otros sueños`) }],
      evidence: after.filter(b.has).map((e) => e.id) });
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
export function findPatterns(entries: Entry[], chart?: Chart | null): Record<Kind, Pattern[]> {
  const days = entries.filter((e) => e.kind !== "dream" && e.signals), dreams = entries.filter((e) => e.kind === "dream" && e.signals);
  const rank = (xs: (Pattern | null)[], n: number) => (xs.filter(Boolean) as Pattern[])
    .filter((p) => p.count >= 4 || p.strength > 0)
    .sort((a, b) => b.strength - a.strength || b.count - a.count).slice(0, n);
  return {
    waking: days.length >= 8 ? rank(topics(days, false).map((tp) => build("waking", days, tp, chart)), 6) : [],
    dream: dreams.length >= 6 ? rank(topics(dreams, true).map((tp) => build("dream", dreams, tp, chart)), 4) : [],
    bridge: bridges(days, dreams),
  };
}

// "This moon, so far": what's come up most since the last new moon.
export function thisMoon(entries: Entry[], since: Date) {
  const now = entries.filter((e) => new Date(e.created_at) >= since);
  const count = new Map<string, number>(), ever = new Map<string, number>();
  for (const e of entries) for (const v of new Set([...(e.signals?.themes ?? []), ...(e.signals?.symbols ?? [])].map(norm))) ever.set(v, (ever.get(v) ?? 0) + 1);
  for (const e of now) for (const v of new Set([...(e.signals?.themes ?? []), ...(e.signals?.symbols ?? [])].map(norm))) count.set(v, (count.get(v) ?? 0) + 1);
  // Words in most of everything you've written are the background, not news.
  for (const [k] of count) if ((ever.get(k) ?? 0) > entries.length * 0.4) count.delete(k);
  return { n: now.length, dreams: now.filter((e) => e.kind === "dream").length, top: [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k) };
}

