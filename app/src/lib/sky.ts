// Astronomy Engine 2.1.19 (MIT, Don Cross), kept in our own code: on Vercel the npm package loaded empty.
import * as A from "./vendor/astronomy.js";

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const signOf = (lon: number) => SIGNS[Math.floor((((lon % 360) + 360) % 360) / 30)];
const norm = (d: number) => ((d % 360) + 360) % 360;
const rad = Math.PI / 180;

const PLANETS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"] as const;
export type Planet = (typeof PLANETS)[number];

export function longitude(p: Planet, date: Date): number {
  if (p === "Sun") return A.SunPosition(date).elon;
  if (p === "Moon") return A.EclipticGeoMoon(date).lon;
  return A.Ecliptic(A.GeoVector(A.Body[p], date, true)).elon;
}

const retro = (p: Planet, date: Date) => {
  const a = longitude(p, date), b = longitude(p, new Date(date.getTime() + 864e5));
  return norm(b - a) > 180;
};

export function phaseName(deg: number): string {
  const names = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  return names[Math.floor(norm(deg + 22.5) / 45)];
}

export interface Sky {
  at: string;
  moonPhase: number; // 0 new, 180 full
  illumination: number; // 0..1
  phase: string;
  moonSign: string;
  sunSign: string;
  nextFull: string;
  nextNew: string;
  retrograde: string[];
  transits?: Transit[]; // to the natal chart, tightest first
  eclipse?: string | null; // e.g. "Total lunar eclipse in 2 days"
}

export interface Transit { planet: Planet; aspect: Aspect; natal: string; orb: number }
export type Aspect = "conjunct" | "sextile" | "square" | "trine" | "opposite";
const ASPECTS: [Aspect, number][] = [["conjunct", 0], ["sextile", 60], ["square", 90], ["trine", 120], ["opposite", 180]];
const ORB = (p: Planet) => (p === "Moon" ? 3 : 1.5);

// Transiting planets in aspect to natal planets and angles, within a tight orb.
export function transitsTo(chart: Chart, date = new Date()): Transit[] {
  const natal: [string, number][] = chart.planets.map((p) => [p.name, p.lon]);
  if (chart.asc != null) natal.push(["Ascendant", chart.asc]);
  if (chart.mc != null) natal.push(["Midheaven", chart.mc]);
  const out: Transit[] = [];
  for (const planet of PLANETS) {
    const lon = longitude(planet, date);
    for (const [name, nlon] of natal) {
      const sep = Math.abs(norm(lon - nlon + 180) - 180);
      for (const [aspect, angle] of ASPECTS) {
        const orb = Math.abs(sep - angle);
        if (orb <= ORB(planet)) out.push({ planet, aspect, natal: name, orb: Math.round(orb * 10) / 10 });
      }
    }
  }
  return out.sort((a, b) => a.orb - b.orb);
}

// A lunar or solar eclipse within three days of the date.
export function eclipseNear(date = new Date()): string | null {
  const from = new Date(date.getTime() - 3 * 864e5);
  const lunar = A.SearchLunarEclipse(from);
  const solar = A.SearchGlobalSolarEclipse(from);
  const near = [
    { kind: `${cap(lunar.kind)} lunar eclipse`, at: lunar.peak.date },
    { kind: `${cap(solar.kind)} solar eclipse`, at: solar.peak.date },
  ].filter((e) => Math.abs(e.at.getTime() - date.getTime()) <= 3 * 864e5)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (!near) return null;
  const d = Math.round((near.at.getTime() - date.getTime()) / 864e5);
  return `${near.kind} ${d === 0 ? "today" : d > 0 ? `in ${d === 1 ? "1 day" : d + " days"}` : `${-d === 1 ? "1 day" : -d + " days"} ago`}`;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function skyAt(date = new Date(), chart?: Chart | null): Sky {
  const moonPhase = A.MoonPhase(date);
  return {
    at: date.toISOString(),
    moonPhase,
    illumination: A.Illumination(A.Body.Moon, date).phase_fraction,
    phase: phaseName(moonPhase),
    moonSign: signOf(longitude("Moon", date)),
    sunSign: signOf(longitude("Sun", date)),
    nextFull: A.SearchMoonPhase(180, date, 40)!.date.toISOString(),
    nextNew: A.SearchMoonPhase(0, date, 40)!.date.toISOString(),
    retrograde: (["Mercury", "Venus", "Mars", "Jupiter", "Saturn"] as Planet[]).filter((p) => retro(p, date)),
    transits: chart ? transitsTo(chart, date) : undefined,
    eclipse: eclipseNear(date),
  };
}

export interface Chart {
  utc: string;
  timeKnown: boolean;
  planets: { name: Planet; lon: number; sign: string; retro: boolean }[];
  asc?: number;
  mc?: number;
  cusps?: number[]; // Placidus house cusps 1..12 (index 0 = 1st house = ascendant)
}

// Ascendant, Midheaven and Placidus houses from local sidereal time.
export function natalChart(utc: Date, lat: number, lon: number, timeKnown: boolean): Chart {
  const planets = PLANETS.map((name) => {
    const l = longitude(name, utc);
    return { name, lon: l, sign: signOf(l), retro: name !== "Sun" && name !== "Moon" && retro(name, utc) };
  });
  if (!timeKnown) return { utc: utc.toISOString(), timeKnown, planets };
  const eps = A.e_tilt(A.MakeTime(utc)).tobl * rad;
  const ramc = norm(A.SiderealTime(utc) * 15 + lon) * rad;
  const phi = lat * rad;
  const asc = norm(Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) / rad);
  const mc = norm(Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) / rad);
  return { utc: utc.toISOString(), timeKnown, planets, asc, mc, cusps: placidus(utc, lat, lon) };
}

// Placidus cusps, the system most modern psychological astrologers use (Rudhyar, Greene, Hand).
// Cusps 11, 12, 2 and 3 trisect the semi-arcs; the rest are opposite. Above about 66° latitude
// Placidus breaks down, so it falls back to equal houses of 30° from the ascendant.
export function placidus(utc: Date, lat: number, lon: number): number[] {
  const eps = A.e_tilt(A.MakeTime(utc)).tobl * rad;
  const ramc = norm(A.SiderealTime(utc) * 15 + lon);
  const phi = lat * rad;
  const lonOfRa = (ra: number) => norm(Math.atan2(Math.sin(ra * rad), Math.cos(ra * rad) * Math.cos(eps)) / rad);
  const mc = lonOfRa(ramc);
  const asc = norm(Math.atan2(Math.cos(ramc * rad), -(Math.sin(ramc * rad) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) / rad);
  if (Math.abs(lat) > 66) return Array.from({ length: 12 }, (_, i) => norm(asc + i * 30));
  // Diurnal semi-arc of the ecliptic point with this longitude, in degrees.
  const sa = (l: number) => {
    const dec = Math.asin(Math.sin(eps) * Math.sin(l * rad));
    const x = -Math.tan(phi) * Math.tan(dec);
    return Math.acos(Math.max(-1, Math.min(1, x))) / rad;
  };
  // offset(l) gives the cusp's right ascension; iterate until the longitude settles.
  const solve = (offset: (l: number) => number) => {
    let l = mc;
    for (let i = 0; i < 50; i++) { const n = lonOfRa(ramc + offset(l)); if (Math.abs(norm(n - l + 180) - 180) < 1e-7) return n; l = n; }
    return l;
  };
  const c11 = solve((l) => sa(l) / 3), c12 = solve((l) => (2 * sa(l)) / 3);
  const c2 = solve((l) => 180 - (2 * (180 - sa(l))) / 3), c3 = solve((l) => 180 - (180 - sa(l)) / 3);
  const c = [asc, c2, c3, mc + 180, c11 + 180, c12 + 180];
  return [...c, ...c.map((x) => x + 180)].map(norm);
}

// Which house (1..12) a longitude falls in.
export function houseOf(lon: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    if (norm(lon - a) < norm(b - a)) return i + 1;
  }
  return 1;
}

export interface NatalAspect { a: string; aspect: Aspect; b: string; orb: number }
// Major aspects within the birth chart. Wider orbs when the Sun or Moon is involved.
export function natalAspects(chart: Chart): NatalAspect[] {
  const pts: [string, number][] = chart.planets.map((p) => [p.name, p.lon]);
  if (chart.asc != null) pts.push(["Ascendant", chart.asc]);
  if (chart.mc != null) pts.push(["Midheaven", chart.mc]);
  const base: Record<Aspect, number> = { conjunct: 8, opposite: 8, square: 7, trine: 7, sextile: 5 };
  const out: NatalAspect[] = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const [a, la] = pts[i], [b, lb] = pts[j];
    if ((a === "Ascendant" || a === "Midheaven") && (b === "Ascendant" || b === "Midheaven")) continue;
    const lum = [a, b].some((x) => x === "Sun" || x === "Moon");
    const sep = Math.abs(norm(la - lb + 180) - 180);
    for (const [aspect, angle] of ASPECTS) {
      const orb = Math.abs(sep - angle);
      if (orb <= base[aspect] - (lum ? 0 : 2)) out.push({ a, aspect, b, orb: Math.round(orb * 10) / 10 });
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

// Wall-clock time in an IANA zone -> UTC, using the browser's historical zone rules.
export function zonedToUtc(dateStr: string, timeStr: string, tz: string): Date {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (t: number) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
        .formatToParts(new Date(t)).map((x) => [x.type, x.value]),
    );
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t;
  };
  let t = wall - offsetAt(wall);
  t = wall - offsetAt(t);
  return new Date(t);
}

export function daysUntil(iso: string, from = new Date()) {
  return Math.round((new Date(iso).getTime() - from.getTime()) / 864e5);
}

const ORD = (n: number) => n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
const deg = (l: number) => `${Math.floor(norm(l) % 30)}° ${signOf(l)}`;

// The birth chart as plain lines for Diane: placements with houses, angles, natal aspects,
// and which natal house each planet is passing through now.
export function chartContext(chart: Chart, place: { lat: number; lon: number } | null | undefined, now = new Date()): string {
  const cusps = chart.timeKnown ? chart.cusps ?? (place ? placidus(new Date(chart.utc), place.lat, place.lon) : undefined) : undefined;
  const lines: string[] = [];
  lines.push(`Natal placements${cusps ? " (Placidus houses)" : ""}: ${chart.planets.map((p) =>
    `${p.name} ${deg(p.lon)}${cusps ? ` in the ${ORD(houseOf(p.lon, cusps))} house` : ""}${p.retro ? " (retrograde)" : ""}`).join("; ")}.`);
  if (chart.asc != null && chart.mc != null) lines.push(`Angles: Ascendant ${deg(chart.asc)}, Midheaven ${deg(chart.mc)}.`);
  if (cusps) lines.push(`House cusps: ${cusps.map((c, i) => `${ORD(i + 1)} ${deg(c)}`).join(", ")}.`);
  if (!chart.timeKnown) lines.push("Birth time unknown: no houses or rising sign, and the Moon's degree may be off by several degrees.");
  const asp = natalAspects(chart).filter((a) => chart.timeKnown || a.a !== "Moon" && a.b !== "Moon" || a.orb < 3).slice(0, 14);
  if (asp.length) lines.push(`Natal aspects, tightest first: ${asp.map((a) => `${a.a} ${a.aspect} ${a.b} (${a.orb}°)`).join("; ")}.`);
  if (cusps) lines.push(`Planets now, by the natal house they are passing through: ${PLANETS.map((p) => `${p} in the ${ORD(houseOf(longitude(p, now), cusps))}`).join(", ")}.`);
  return lines.join("\n");
}

// The lunar cycle a moment falls in: from the new moon before it to the next one, named by its full moon's sign.
export interface Cycle { start: Date; end: Date; full: Date; fullSign: string }
const cycles = new Map<string, Cycle>();
export function lunarCycle(date: Date): Cycle {
  const start = A.SearchMoonPhase(0, date, -32)!.date;
  const key = start.toISOString().slice(0, 13);
  const hit = cycles.get(key); if (hit) return hit;
  const end = A.SearchMoonPhase(0, new Date(start.getTime() + 864e5), 32)!.date;
  const full = A.SearchMoonPhase(180, start, 32)!.date;
  const c = { start, end, full, fullSign: signOf(longitude("Moon", full)) };
  cycles.set(key, c); return c;
}

// The next full and new moon counting from the start of today, so tonight's is still tonight's after its exact minute.
export function turnsFrom(now: Date) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { full: A.SearchMoonPhase(180, day, 40)!.date.toISOString(), fresh: A.SearchMoonPhase(0, day, 40)!.date.toISOString() };
}

// When the Moon leaves the sign it's in, to the minute, and which sign comes next. A stay lasts about two and a half days.
export function nextIngress(from = new Date()): { at: Date; sign: string } {
  const now = signOf(longitude("Moon", from));
  let a = from.getTime(), b = a;
  do { a = b; b += 3 * 3600e3; } while (signOf(longitude("Moon", new Date(b))) === now);
  while (b - a > 30e3) { const m = (a + b) / 2; if (signOf(longitude("Moon", new Date(m))) === now) a = m; else b = m; }
  return { at: new Date(b), sign: signOf(longitude("Moon", new Date(b))) };
}
// The constellation really behind the Moon. Signs are twelve equal slices counted from the March equinox; the star figures
// they were named after have drifted almost a whole sign since, and come in all sizes.
export const starsBehindMoon = (d: Date): string => { const e = A.EquatorFromVector(A.GeoMoon(d)); return A.Constellation(e.ra, e.dec).name; };
export const moonSignAt = (iso: string | Date) => signOf(longitude("Moon", new Date(iso)));
