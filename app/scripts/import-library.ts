// Loads the books in ../library into Diane's library on Supabase.
// Run once Diane is online:  SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/import-library.ts
// Each book is a .txt file listed in ../library/books.json (public domain, in git)
// or ../library/licensed/books.json (your licensed books, kept out of git). Books already on the shelf (same title) are skipped.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { split } from "../src/lib/split";

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first."); process.exit(1); }
const dir = join(import.meta.dirname, "..", "..", "library");

interface Book { file: string; title: string; author?: string; edition?: string; origin?: string; license: "public_domain" | "licensed" | "own_notes"; license_holder?: string; terms?: string }
const lists = [join(dir, "books.json"), join(dir, "licensed", "books.json")].filter((p) => existsSync(p));
const books: Book[] = lists.flatMap((p) => JSON.parse(readFileSync(p, "utf8")));

// New secret keys (sb_secret_...) go in apikey only; legacy service_role keys (JWTs) also go in authorization.
const keyHeaders = (k: string): Record<string, string> => (k.startsWith("eyJ") ? { apikey: k, authorization: `Bearer ${k}` } : { apikey: k });

async function db(path: string, init: RequestInit = {}) {
  const r = await fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...keyHeaders(key!), "content-type": "application/json", prefer: "return=representation", ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  const body = await r.text();
  return body ? JSON.parse(body) : null;
}

// Blavatsky's racial theories stay out (README, "How she uses them").
const RACES = /\b(root-?\s?race|sub-?\s?race|(lower|inferior|superior|higher|savage|degenerate|senile|dying|extinct|negro|black|yellow|white|semitic|[aâ]ryan|turanian|atlantean|lemurian|third|fourth|fifth|sixth|seventh) races?|savage(s|ry)?|negro(es)?|hottentots?|bushm[ae]n|tasmanians?|papuans?|half-?animal|semi-?animal|sacred spark|karmic necessity|degenerate in spirit)/i;

const shelf = new Set(((await db("library_sources?select=title")) as { title: string }[]).map((s) => s.title));
for (const b of books) {
  if (shelf.has(b.title)) { console.log(`skip  ${b.title} (already on the shelf)`); continue; }
  const all = split([{ page: null, text: readFileSync(join(dir, b.file), "utf8") }]);
  const passages = b.author === "Helena Blavatsky" ? all.filter((p) => !RACES.test(p.text)) : all;
  const { file, ...meta } = b;
  const [source] = await db("library_sources", { method: "POST", body: JSON.stringify(meta) });
  for (let i = 0; i < passages.length; i += 200)
    await db("library_passages", { method: "POST", body: JSON.stringify(passages.slice(i, i + 200).map((p: object) => ({ ...p, source_id: source.id }))), headers: { prefer: "return=minimal" } });
  await db(`library_sources?id=eq.${source.id}`, { method: "PATCH", body: JSON.stringify({ passages: passages.length }), headers: { prefer: "return=minimal" } });
  console.log(`added ${b.title}: ${passages.length} passages`);
}
