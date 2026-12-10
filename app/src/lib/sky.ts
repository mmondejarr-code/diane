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
}

export function skyAt(date = new Date()): Sky {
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
