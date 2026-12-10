import { addEntry, accessToken, listEntries, updateEntry, type Entry, type Profile } from "./db";
import { skyAt } from "./sky";
import { here, placeName, weatherAt } from "./geo";

export const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

async function post(path: string, body: unknown) {
  const token = await accessToken();
  const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Diane is resting.");
  return j;
}

// Save first (the entry must never be lost), then ask Diane for her reply and the entry's signals.
export async function saveAndAsk(kind: Entry["kind"], text: string, profile: Profile | null) {
  const sky = skyAt(new Date(), profile?.chart);
  const loc = await here();
  const [name, weather] = loc ? await Promise.all([placeName(loc.lat, loc.lon), weatherAt(loc.lat, loc.lon)]) : ["", null];
  const recent = await listEntries(80);
  const entry = await addEntry({ kind, text, sky, place: loc ? { name, ...loc } : null, weather });
  try {
    const { reply, signals } = await post("/api/diane", { entry, recent, profile, sky, tz });
    await updateEntry(entry.id, { reply, signals });
    return { entry: { ...entry, reply, signals } as Entry, error: null };
  } catch (e: any) {
    return { entry, error: e.message as string };
  }
}

// Moving an entry to another date moves its sky with it.
export async function redate(entry: Entry, when: Date, profile: Profile | null): Promise<Entry> {
  const patch = { created_at: when.toISOString(), sky: skyAt(when, profile?.chart) };
  await updateEntry(entry.id, patch);
  return { ...entry, ...patch };
}

export async function readPatterns(entries: Entry[]) {
  return post("/api/patterns", { entries, tz });
}
