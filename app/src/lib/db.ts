import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Sky, Chart } from "./sky";
import { t } from "./i18n";
import { clearDevice, device } from "./device";

// Supabase's sign-in errors, in the app's words (others pass through as they come).
const AUTH_ES: Record<string, string> = {
  "Invalid login credentials": "Ese correo y esa contraseña no coinciden.",
  "User already registered": "Ya hay una cuenta con ese correo.",
  "Email not confirmed": "Todavía no confirmas tu correo. Revisa tu bandeja.",
  "Password should be at least 8 characters.": "La contraseña necesita al menos 8 caracteres.",
  "New password should be different from the old password.": "La contraseña nueva tiene que ser distinta a la anterior.",
};
const authError = (m?: string) => (!m ? null : /fetch|network|load failed/i.test(m) ? t("There's no connection. Try again.", "No hay conexión. Inténtalo otra vez.") : t(m, AUTH_ES[m] ?? "No se pudo. Inténtalo otra vez."));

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
  reply?: string | null;   // Diane's first answer, kept for previews
  thread?: Turn[];         // the whole exchange after the entry: her replies and questions, your answers
  asking?: boolean;        // true while her last question waits for an answer
  signals?: Signals | null;
}

export interface Turn { who: "diane" | "you"; text: string; at: string }

// What Diane pulls out of each entry. Patterns are built on these.
export interface Signals {
  mood: number;   // -2 very low .. 2 very good
  energy: number; // -2 drained .. 2 wired
  themes: string[];
  people: string[];
  places: string[];
  body: string[];
  symbols: string[]; // dream symbols, empty for day entries
  language: string;  // e.g. "es", "en", "es+en"
  es?: Record<string, string>; // the English words above, in Spanish, for the screen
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
export const ls = {
  get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem("diane:" + k) ?? "") as T; } catch { return d; } },
  set(k: string, v: unknown) { localStorage.setItem("diane:" + k, JSON.stringify(v)); },
};

export async function currentUser(): Promise<{ id: string; email?: string } | null> {
  if (demo) return ls.get("user", null);
  const { data, error } = await supabase!.auth.getSession();
  if (error?.name === "AuthRetryableFetchError") throw error; // no connection is not the same as signed out
  return data.session?.user ?? null;
}

export async function signInWithGoogle() {
  if (demo) { ls.set("user", { id: "demo" }); location.reload(); return; }
  await supabase!.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
}

export async function signInWithEmail(email: string, password: string, create: boolean): Promise<{ error: string | null; confirm?: boolean }> {
  if (demo) { ls.set("user", { id: "demo", email }); return { error: null }; }
  const r = create
    ? await supabase!.auth.signUp({ email, password })
    : await supabase!.auth.signInWithPassword({ email, password });
  // A new account with no session is waiting for its email to be confirmed.
  return { error: authError(r.error?.message), confirm: create && !r.error && !r.data.session };
}

// Something written and not saved yet, which signing out would take with it.
export const unsaved = () => device.keys().some((k) => k.startsWith("draft:"));

export async function signOut() {
  if (demo) localStorage.removeItem("diane:user");
  else await supabase!.auth.signOut();
  clearDevice();
}

export async function accessToken(): Promise<string | null> {
  if (demo) return null;
  return (await supabase!.auth.getSession()).data.session?.access_token ?? null;
}

export async function getProfile(): Promise<Profile | null> {
  if (demo) return ls.get("profile", null);
  const { data, error } = await supabase!.from("profiles").select("*").abortSignal(cap()).maybeSingle();
  if (error) throw error; // a failed read must never look like a new account
  return (data as Profile) ?? null;
}

export async function saveProfile(p: Profile) {
  if (demo) return ls.set("profile", p);
  const user = await currentUser();
  const { error } = await supabase!.from("profiles").upsert({ user_id: user!.id, ...p }).abortSignal(cap());
  if (error) throw error;
}

// The newest entries, and how many there are in all.
export const PAGE = 200;
export async function firstPage(): Promise<{ entries: Entry[]; total: number }> {
  if (demo) { const all = ls.get<Entry[]>("entries", []); return { entries: all.slice(0, PAGE), total: all.length }; }
  const { data, error, count } = await supabase!.from("entries").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(0, PAGE - 1).abortSignal(cap());
  if (error) throw error;
  return { entries: data as Entry[], total: count ?? data.length };
}
// Every entry, a page at a time: the database hands over only so many at once, and says nothing when it stops short.
export async function allEntries(from: Entry[] = []): Promise<Entry[]> {
  if (demo) return ls.get<Entry[]>("entries", []);
  const got = new Map(from.map((e) => [e.id, e]));
  for (let at = from.length; ;) {
    const { data, error } = await supabase!.from("entries").select("*").order("created_at", { ascending: false }).order("id").range(at, at + 499).abortSignal(cap());
    if (error) throw error;
    for (const e of data as Entry[]) got.set(e.id, e);
    if (!data.length) return [...got.values()];
    at += data.length;
  }
}

export async function listEntries(limit: number): Promise<Entry[]> {
  if (demo) return ls.get<Entry[]>("entries", []).slice(0, limit);
  const { data, error } = await supabase!.from("entries").select("*").order("created_at", { ascending: false }).limit(limit).abortSignal(cap());
  if (error) throw error;
  return data as Entry[];
}

// Writes give up after 15 seconds, so a dead connection becomes a message and not a frozen screen.
export const cap = () => AbortSignal.timeout(15000);

// The id is made on the device: trying again after a lost answer writes the same entry, never a second one.
export async function addEntry(e: Omit<Entry, "created_at"> & { created_at?: string }): Promise<Entry> {
  if (demo) {
    const entry = { ...e, created_at: e.created_at ?? new Date().toISOString() };
    ls.set("entries", [entry, ...ls.get<Entry[]>("entries", []).filter((x) => x.id !== e.id)].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    return entry;
  }
  const user = await currentUser();
  const { data, error } = await supabase!.from("entries").upsert({ ...e, user_id: user!.id }).select().abortSignal(cap()).single();
  if (error) throw error;
  return data as Entry;
}

export async function updateEntry(id: string, patch: Partial<Omit<Entry, "id">>) {
  if (demo) {
    ls.set("entries", ls.get<Entry[]>("entries", []).map((x) => (x.id === id ? { ...x, ...patch } : x))
      .sort((a, b) => b.created_at.localeCompare(a.created_at)));
    return;
  }
  const { error } = await supabase!.from("entries").update(patch).eq("id", id).abortSignal(cap());
  if (error) throw error;
}

export async function deleteEntry(id: string) {
  if (demo) return ls.set("entries", ls.get<Entry[]>("entries", []).filter((x) => x.id !== id));
  const { error } = await supabase!.from("entries").delete().eq("id", id).abortSignal(cap());
  if (error) throw error;
}

// Notes to the future self, words included: it's all theirs. A missing table (its migration not run yet) is just no notes.
async function allLetters(): Promise<unknown[]> {
  if (demo) return ls.get<unknown[]>("letters", []);
  const { data, error } = await supabase!.from("letters").select("created_at, opens_on, opened_at, text").order("opens_on").limit(1000).abortSignal(cap());
  if (error && error.code !== "PGRST205" && error.code !== "42P01") throw error;
  return data ?? [];
}

// Everything Diane holds about this person, as one file.
export async function exportAll() {
  const [profile, entries, letters] = await Promise.all([getProfile(), allEntries(), allLetters()]);
  // Her readings, the conversations about patterns and the notes live on this device; they're yours too.
  const on_this_device = Object.fromEntries(device.keys().map((k) => [k, device.get<unknown>(k, null)]));
  return { exported_at: new Date().toISOString(), profile, entries, letters_to_yourself: letters, on_this_device };
}

// Deletes the account and everything in it. With Supabase this goes through the server, which holds the admin key.
export async function deleteEverything(): Promise<string | null> {
  if (demo) { Object.keys(localStorage).filter((k) => k.startsWith("diane:")).forEach((k) => localStorage.removeItem(k)); return null; }
  const r = await fetch("/api/delete-account", { method: "POST", headers: { authorization: `Bearer ${await accessToken()}` } }).catch(() => null);
  if (!r?.ok) return t("Couldn't delete right now. Nothing was removed.", "Ahorita no se pudo borrar. No se quitó nada.");
  await signOut();
  return null;
}

export async function sendPasswordReset(email: string): Promise<string | null> {
  if (demo) return null;
  const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
  return authError(error?.message);
}

export async function setNewPassword(password: string): Promise<string | null> {
  if (demo) return null;
  const { error } = await supabase!.auth.updateUser({ password });
  return authError(error?.message);
}
