import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Sky, Chart } from "./sky";

export interface Place { name: string; lat: number; lon: number; tz?: string }
export interface Weather { tempC: number; code: number; cloud: number; label: string }

export interface Entry {
  id: string;
  created_at: string;
  kind: "day" | "dream";
  text: string;
  sky: Sky;
  place?: Place | null;
  weather?: Weather | null;
  reply?: string | null;
}

export interface Profile {
  name: string;
  birth_date: string;
  birth_time: string | null; // null = unknown
  birth_place: Place;
  chart: Chart;
}

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const demo = !url || !key;
export const supabase: SupabaseClient | null = demo ? null : createClient(url!, key!);

// ---- demo mode: everything stays in this browser ----
const ls = {
  get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem("diane:" + k) ?? "") as T; } catch { return d; } },
  set(k: string, v: unknown) { localStorage.setItem("diane:" + k, JSON.stringify(v)); },
};

export async function currentUser(): Promise<{ id: string; email?: string } | null> {
  if (demo) return ls.get("user", null);
  const { data } = await supabase!.auth.getSession();
  return data.session?.user ?? null;
}

export async function signInWithGoogle() {
  if (demo) { ls.set("user", { id: "demo" }); location.reload(); return; }
  await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
}

export async function signInWithEmail(email: string, password: string, create: boolean) {
  if (demo) { ls.set("user", { id: "demo", email }); return null; }
  const r = create
    ? await supabase!.auth.signUp({ email, password })
    : await supabase!.auth.signInWithPassword({ email, password });
  return r.error?.message ?? null;
}

export async function signOut() {
  if (demo) localStorage.removeItem("diane:user");
  else await supabase!.auth.signOut();
}

export async function accessToken(): Promise<string | null> {
  if (demo) return null;
  return (await supabase!.auth.getSession()).data.session?.access_token ?? null;
}

export async function getProfile(): Promise<Profile | null> {
  if (demo) return ls.get("profile", null);
  const { data } = await supabase!.from("profiles").select("*").maybeSingle();
  return (data as Profile) ?? null;
}

export async function saveProfile(p: Profile) {
  if (demo) return ls.set("profile", p);
  const user = await currentUser();
  const { error } = await supabase!.from("profiles").upsert({ user_id: user!.id, ...p });
  if (error) throw error;
}

export async function listEntries(limit = 200): Promise<Entry[]> {
  if (demo) return ls.get<Entry[]>("entries", []).slice(0, limit);
  const { data, error } = await supabase!.from("entries").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data as Entry[];
}

export async function addEntry(e: Omit<Entry, "id" | "created_at">): Promise<Entry> {
  if (demo) {
    const entry = { ...e, id: crypto.randomUUID(), created_at: new Date().toISOString() };
    ls.set("entries", [entry, ...ls.get<Entry[]>("entries", [])]);
    return entry;
  }
  const user = await currentUser();
  const { data, error } = await supabase!.from("entries").insert({ ...e, user_id: user!.id }).select().single();
  if (error) throw error;
  return data as Entry;
}

export async function setReply(id: string, reply: string) {
  if (demo) {
    ls.set("entries", ls.get<Entry[]>("entries", []).map((x) => (x.id === id ? { ...x, reply } : x)));
    return;
  }
  await supabase!.from("entries").update({ reply }).eq("id", id);
}
