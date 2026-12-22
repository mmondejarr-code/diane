import { cap, currentUser, demo, ls, supabase } from "./db";

// A note to your future self. The list never carries the words: those are fetched on the day, when you open it.
// Diane isn't sent these notes, sealed or open.
export interface Letter { id: string; created_at: string; opens_on: string; opened_at: string | null }
type Whole = Letter & { text: string };

export const localDay = (d = new Date()) => d.toLocaleDateString("en-CA"); // YYYY-MM-DD, here
export const dayOf = (s: string) => new Date(s + "T12:00");
export const arrived = (l: Letter) => l.opens_on <= localDay();

const mine = () => ls.get<Whole[]>("letters", []);
// null when the table isn't there yet (its migration hasn't been run) or can't be reached: the feature stays out of sight.
export async function listLetters(): Promise<Letter[] | null> {
  if (demo) return mine().map(({ text: _, ...l }) => l);
  const { data, error } = await supabase!.from("letters").select("id, created_at, opens_on, opened_at").order("opens_on").abortSignal(cap());
  if (error) { console.warn("letters:", error.message); return null; }
  return data as Letter[];
}
export async function sealLetter(id: string, text: string, opens_on: string): Promise<Letter> {
  const l: Letter = { id, created_at: new Date().toISOString(), opens_on, opened_at: null };
  if (demo) { ls.set("letters", [...mine().filter((x) => x.id !== id), { ...l, text }]); return l; }
  const user = await currentUser();
  const { error } = await supabase!.from("letters").upsert({ ...l, text, user_id: user!.id }).abortSignal(cap());
  if (error) throw error;
  return l;
}
// The words, only once their day has come.
export async function readLetter(id: string): Promise<string | null> {
  if (demo) return mine().find((x) => x.id === id && arrived(x))?.text ?? null;
  const { data, error } = await supabase!.from("letters").select("text").eq("id", id).lte("opens_on", localDay()).abortSignal(cap()).maybeSingle();
  if (error) throw error;
  return data?.text ?? null;
}
export async function markOpened(id: string): Promise<string> {
  const opened_at = new Date().toISOString();
  if (demo) ls.set("letters", mine().map((x) => (x.id === id ? { ...x, opened_at } : x)));
  else { const { error } = await supabase!.from("letters").update({ opened_at }).eq("id", id).abortSignal(cap()); if (error) throw error; }
  return opened_at;
}
export async function deleteLetter(id: string) {
  if (demo) return ls.set("letters", mine().filter((x) => x.id !== id));
  const { error } = await supabase!.from("letters").delete().eq("id", id).abortSignal(cap());
  if (error) throw error;
}
