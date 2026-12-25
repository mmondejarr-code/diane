// When reminders are due. Shared by the app (to show it) and the server (to send it).
export interface Reminders { tz: string; lang: string; checks: number; night: string | null; morning: string | null }
export type Kind = "check" | "night" | "morning";
export interface Due { kind: Kind; minute: number; key: string }

const FROM = 10 * 60, TO = 20 * 60 + 30; // daytime questions, between 10:00 and 20:30
const hash = (s: string) => { let x = 2166136261; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
const minutes = (s: string) => { const m = s.match(/^([01]?\d|2[0-3]):([0-5]\d)/); return m ? +m[1] * 60 + +m[2] : null; };

export function localClock(at: Date, tz: string): { day: string; minute: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minute: +p.hour * 60 + +p.minute };
}
// The day's reminders. The daytime ones fall at a different, unguessable minute each day: a question you expect stops being one.
export function scheduleFor(who: string, day: string, r: Reminders): Due[] {
  const out: Due[] = [], n = Math.min(6, Math.max(0, r.checks)), slot = (TO - FROM) / Math.max(1, n);
  for (let i = 0; i < n; i++) out.push({ kind: "check", minute: Math.floor(FROM + slot * i + (hash(`${who}${day}${i}`) % Math.floor(slot * 0.8))), key: `${day}:check${i}` });
  for (const kind of ["night", "morning"] as const) { const m = r[kind] ? minutes(r[kind]!) : null; if (m !== null) out.push({ kind, minute: m, key: `${day}:${kind}` }); }
  return out;
}
// What should go out now: anything whose minute came in the last quarter of an hour and hasn't been sent.
export function dueNow(who: string, at: Date, r: Reminders, sent: string[], late = 15): Due[] {
  const now = localClock(at, r.tz), before = localClock(new Date(at.getTime() - late * 60e3), r.tz), days = [...new Set([before.day, now.day])];
  return days.flatMap((day) => scheduleFor(who, day, r)).filter((d) => {
    const day = d.key.slice(0, 10), ago = now.minute - d.minute + (day === now.day ? 0 : 1440);
    return ago >= 0 && ago < late && !sent.includes(d.key);
  });
}
