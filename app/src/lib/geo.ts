import type { Place, Weather } from "./db";
import { ui } from "./i18n";

// Nothing here may hang: every request gives up after four seconds.
const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(4000) });

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Open-Meteo (no key) for place search and weather; BigDataCloud (no key) for the name of where you are.
export async function searchPlace(q: string): Promise<Place[]> {
  // The service only knows city names: what follows a comma ("Paris, Texas") sorts the answers instead.
  const [city, ...rest] = q.split(",").map((x) => x.trim()), hint = plain(rest.join(" "));
  const r = await get(`https://geocoding-api.open-meteo.com/v1/search?count=${hint ? 30 : 6}&language=${ui}&name=${encodeURIComponent(city)}`);
  const j = await r.json();
  const all: Place[] = (j.results ?? []).map((x: any) => ({
    name: [x.name, x.admin1, x.country].filter(Boolean).join(", "),
    lat: x.latitude, lon: x.longitude, tz: x.timezone,
  }));
  const fits = hint ? all.filter((p) => plain(p.name).includes(hint)) : all;
  return (fits.length ? fits : all).slice(0, 6);
}

// About a kilometer: enough for the city and the weather, not for your door.
export function here(): Promise<{ lat: number; lon: number } | null> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) }),
      () => ok(null), { timeout: 8000, maximumAge: 30 * 60e3 },
    );
  });
}

export async function placeName(lat: number, lon: number): Promise<string> {
  try {
    const r = await get(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=${ui}`);
    const j = await r.json();
    return [j.city || j.locality, j.countryName].filter(Boolean).join(", ");
  } catch { return ""; }
}

const WMO: Record<number, string> = { 0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog", 51: "drizzle", 53: "drizzle", 55: "drizzle", 61: "rain", 63: "rain", 65: "heavy rain", 71: "snow", 73: "snow", 75: "heavy snow", 80: "showers", 81: "showers", 82: "heavy showers", 95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm" };

export async function weatherAt(lat: number, lon: number): Promise<Weather | null> {
  try {
    const r = await get(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,cloud_cover`);
    const c = (await r.json()).current;
    return { tempC: Math.round(c.temperature_2m), code: c.weather_code, cloud: c.cloud_cover, label: WMO[c.weather_code] ?? "" };
  } catch { return null; }
}
