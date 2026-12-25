// The app's own words in English or Spanish. Diane's replies follow the language you write or speak in; this is the interface.
export type UiLang = "en" | "es";
const saved = (typeof localStorage !== "undefined" ? localStorage.getItem("diane:ui") : typeof self !== "undefined" && self.name?.startsWith("ui:") ? self.name.slice(3) : null) as UiLang | null;
export const ui: UiLang = saved ?? (typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("es") ? "es" : "en");
export const locale = ui === "es" ? "es-MX" : "en-US";
if (typeof document !== "undefined") document.documentElement.lang = ui; // so VoiceOver reads it with the right voice
export const t = (en: string, es: string) => (ui === "es" ? es : en);
export function setUi(l: UiLang) { localStorage.setItem("diane:ui", l); location.reload(); }

const SIGN_ES: Record<string, string> = {
  Aries: "Aries", Taurus: "Tauro", Gemini: "Géminis", Cancer: "Cáncer", Leo: "Leo", Virgo: "Virgo", Libra: "Libra",
  Scorpio: "Escorpio", Sagittarius: "Sagitario", Capricorn: "Capricornio", Aquarius: "Acuario", Pisces: "Piscis",
};
export const sign = (s: string) => (ui === "es" ? SIGN_ES[s] ?? s : s);

// The Moon strays a little from the zodiac, so a few other constellations can turn up behind her.
const STARS_ES: Record<string, string> = { Scorpius: "Escorpio", Capricornus: "Capricornio", Ophiuchus: "Ofiuco", Orion: "Orión", Auriga: "Auriga", Sextans: "Sextante", Cetus: "Cetus", Corvus: "Corvus" };
export const stars = (s: string) => (ui === "es" ? STARS_ES[s] ?? SIGN_ES[s] ?? s : s);

const PHASE_ES: Record<string, string> = {
  "New moon": "Luna nueva", "Waxing crescent": "Luna creciente", "First quarter": "Cuarto creciente", "Waxing gibbous": "Gibosa creciente",
  "Full moon": "Luna llena", "Waning gibbous": "Gibosa menguante", "Last quarter": "Cuarto menguante", "Waning crescent": "Luna menguante",
};
export const phase = (s: string) => (ui === "es" ? PHASE_ES[s] ?? s : s);

const WEATHER_ES: Record<string, string> = { clear: "despejado", "mostly clear": "casi despejado", "partly cloudy": "parcialmente nublado", overcast: "nublado", fog: "niebla", drizzle: "llovizna", rain: "lluvia", "heavy rain": "lluvia fuerte", snow: "nieve", "heavy snow": "nevada fuerte", showers: "chubascos", "heavy showers": "chubascos fuertes", thunderstorm: "tormenta" };
export const weather = (s: string) => (ui === "es" ? WEATHER_ES[s] ?? s : s);

const PLANET_ES: Record<string, string> = { Sun: "Sol", Moon: "Luna", Mercury: "Mercurio", Venus: "Venus", Mars: "Marte", Jupiter: "Júpiter", Saturn: "Saturno", Uranus: "Urano", Neptune: "Neptuno", Pluto: "Plutón", Ascendant: "Ascendente", Midheaven: "Medio cielo" };
export const planet = (s: string) => (ui === "es" ? PLANET_ES[s] ?? s : s);
const ASPECT_ES: Record<string, string> = { conjunct: "en conjunción con", sextile: "en sextil con", square: "en cuadratura con", trine: "en trígono con", opposite: "en oposición a" };
export const aspect = (s: string) => (ui === "es" ? ASPECT_ES[s] ?? s : s);
