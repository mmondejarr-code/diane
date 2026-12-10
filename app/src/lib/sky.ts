import * as A from "astronomy-engine";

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
}

// Ascendant and Midheaven from local sidereal time; houses are whole-sign from the ascendant.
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
  return { utc: utc.toISOString(), timeKnown, planets, asc, mc };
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
