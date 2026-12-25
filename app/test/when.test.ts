import assert from "node:assert/strict";
import { dueNow, scheduleFor, type Reminders } from "../src/lib/when";

const r: Reminders = { tz: "America/Mexico_City", lang: "es", checks: 3, night: "23:55", morning: "07:30" };
// A whole week of five-minute ticks: everything planned goes out exactly once, close to its time, even across midnight.
const sent: string[] = [], got: string[] = [];
for (let at = Date.parse("2026-12-20T06:00:00Z"); at < Date.parse("2026-12-27T06:20:00Z"); at += 5 * 60e3) for (const d of dueNow("a", new Date(at), r, sent)) { sent.push(d.key); got.push(d.key); }
const week = got.filter((k) => k >= "2026-12-20" && k < "2026-12-27"); // the first tick also owes the night before
assert.equal(new Set(got).size, got.length); assert.equal(week.length, 7 * 5);
const a = scheduleFor("a", "2026-12-20", r), b = scheduleFor("a", "2026-12-21", r), checks = a.filter((d) => d.kind === "check");
assert.ok(checks.every((d) => d.minute >= 600 && d.minute < 1230)); assert.notDeepEqual(a.map((d) => d.minute), b.map((d) => d.minute));
assert.equal(dueNow("a", new Date(), { ...r, checks: 0, night: null, morning: null }, []).length, 0);
console.log("reminders: ok");
