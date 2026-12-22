import { useEffect, useState, useSyncExternalStore } from "react";
import { cap, currentUser, demo, ls, supabase } from "./db";

// Photos on entries, the stickers cut from them, and the collages made of stickers.
// They are yours to look at: Diane is never sent them. The one picture she reads is a diary page you ask her to copy out.
export interface Picture { id: string; created_at: string; kind: "photo" | "sticker"; entry_id: string | null; path: string; w: number; h: number }
export interface Placed { key: string; id: string; x: number; y: number; w: number; r: number } // center and width as a share of the page; turn in degrees
export interface Collage { id: string; created_at: string; paper: string; items: Placed[] }
interface Shelf { pictures: Picture[]; collages: Collage[] }

// ---------- what's loaded, shared by every screen; null while the feature isn't set up (its migration not run) ----------
let shelf: Shelf | null = null;
const watchers = new Set<() => void>();
const put = (s: Shelf | null) => { shelf = s; watchers.forEach((f) => f()); };
const change = (f: (s: Shelf) => Shelf) => shelf && put(f(shelf));
export const useShelf = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => shelf);

export async function loadShelf() {
  urls.forEach((u) => u.then(URL.revokeObjectURL).catch(() => {})); urls.clear();
  if (demo) return put({ pictures: ls.get("pictures", []), collages: ls.get("collages", []) });
  put(null);
  const [p, c] = await Promise.all([
    supabase!.from("pictures").select("id, created_at, kind, entry_id, path, w, h").order("created_at", { ascending: false }).limit(1000).abortSignal(cap()),
    supabase!.from("collages").select("id, created_at, paper, items").order("created_at", { ascending: false }).limit(1000).abortSignal(cap()),
  ]);
  if (p.error || c.error) { console.warn("pictures:", (p.error ?? c.error)!.message); return; }
  put({ pictures: p.data as Picture[], collages: c.data as Collage[] });
  // A photo whose entry is gone goes too, in case that was interrupted.
  for (const x of p.data as Picture[]) if (x.kind === "photo" && !x.entry_id) deletePicture(x).catch(() => {});
}
const keepDemo = () => { if (demo && shelf) { ls.set("pictures", shelf.pictures); ls.set("collages", shelf.collages); } };

// ---------- the files ----------
// In demo mode they stay in this browser's own database; with Supabase, in a private bucket, each person in their own folder.
function local<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, no) => {
    const o = indexedDB.open("diane-pictures", 1);
    o.onupgradeneeded = () => o.result.createObjectStore("files");
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const r = run(o.result.transaction("files", mode).objectStore("files")); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); };
  });
}
export const forgetLocalPictures = () => { indexedDB.deleteDatabase("diane-pictures"); };
async function fileOf(path: string): Promise<Blob> {
  if (demo) { const [type, bytes] = (await local("readonly", (s) => s.get(path))) as [string, ArrayBuffer]; return new Blob([bytes], { type }); }
  const { data, error } = await supabase!.storage.from("pictures").download(path);
  if (error) throw error;
  return data;
}
const urls = new Map<string, Promise<string>>();
export function urlOf(path: string): Promise<string> {
  let u = urls.get(path);
  if (!u) { u = fileOf(path).then((b) => URL.createObjectURL(b)); u.catch(() => urls.delete(path)); urls.set(path, u); }
  return u;
}
export function usePicture(p?: Picture | null): { url: string | null; failed: boolean } {
  const [s, set] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false });
  useEffect(() => {
    if (!p) return;
    let live = true; set({ url: null, failed: false });
    urlOf(p.path).then((url) => live && set({ url, failed: false })).catch(() => live && set({ url: null, failed: true }));
    return () => { live = false; };
  }, [p?.path]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

const toBlob = (c: HTMLCanvasElement, type: string) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), type, 0.86));
export const loadImage = async (src: string) => { const im = new Image(); im.src = src; await im.decode(); return im; };

async function add(kind: Picture["kind"], canvas: HTMLCanvasElement, entry_id: string | null): Promise<Picture> {
  const id = crypto.randomUUID(), type = kind === "photo" ? "image/jpeg" : "image/png", file = await toBlob(canvas, type);
  const user = await currentUser(), path = `${user!.id}/${id}.${kind === "photo" ? "jpg" : "png"}`;
  const p: Picture = { id, created_at: new Date().toISOString(), kind, entry_id, path, w: canvas.width, h: canvas.height };
  if (demo) { const bytes = await file.arrayBuffer(); await local("readwrite", (s) => s.put([type, bytes], path)); }
  else {
    const up = await supabase!.storage.from("pictures").upload(path, file, { contentType: type, upsert: true });
    if (up.error) throw up.error;
    const { error } = await supabase!.from("pictures").insert({ ...p, user_id: user!.id }).abortSignal(cap());
    if (error) { supabase!.storage.from("pictures").remove([path]); throw error; }
  }
  change((s) => ({ ...s, pictures: [p, ...s.pictures] })); keepDemo();
  return p;
}
// Redrawn at a reasonable size. Redrawing also leaves behind what a camera hides in the file, such as where it was taken.
async function redraw(file: File, max: number) {
  const url = URL.createObjectURL(file);
  try {
    const im = await loadImage(url), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext("2d")!; g.fillStyle = "#F8F2EA"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
export const addPhoto = async (file: File, entry_id: string) => add("photo", await redraw(file, 1600), entry_id);
// A diary page, ready to be read: big enough for small handwriting, as plain JPEG data.
export const pageData = async (file: File) => (await redraw(file, 1568)).toDataURL("image/jpeg", 0.82).split(",")[1];
export const addSticker = (canvas: HTMLCanvasElement, entry_id: string | null) => add("sticker", canvas, entry_id);

export async function deletePicture(p: Picture) {
  if (demo) await local("readwrite", (s) => s.delete(p.path));
  else {
    const f = await supabase!.storage.from("pictures").remove([p.path]); if (f.error) throw f.error;
    const { error } = await supabase!.from("pictures").delete().eq("id", p.id).abortSignal(cap()); if (error) throw error;
  }
  const without = shelf?.collages.filter((c) => c.items.some((i) => i.id === p.id)) ?? [];
  change((s) => ({ ...s, pictures: s.pictures.filter((x) => x.id !== p.id) })); keepDemo();
  for (const c of without) await saveCollage({ ...c, items: c.items.filter((i) => i.id !== p.id) }).catch(() => {});
}
// Before an entry is deleted: its photos go with it. Stickers cut from them are kept; they have a life of their own.
export async function deletePhotosOf(entry: string) {
  for (const p of shelf?.pictures.filter((x) => x.kind === "photo" && x.entry_id === entry) ?? []) await deletePicture(p);
}

export async function saveCollage(c: Collage) {
  if (!demo) {
    const user = await currentUser();
    const { error } = await supabase!.from("collages").upsert({ ...c, user_id: user!.id }).abortSignal(cap());
    if (error) throw error;
  }
  change((s) => ({ ...s, collages: s.collages.some((x) => x.id === c.id) ? s.collages.map((x) => (x.id === c.id ? c : x)) : [c, ...s.collages] })); keepDemo();
}
export async function deleteCollage(id: string) {
  if (!demo) { const { error } = await supabase!.from("collages").delete().eq("id", id).abortSignal(cap()); if (error) throw error; }
  change((s) => ({ ...s, collages: s.collages.filter((x) => x.id !== id) })); keepDemo();
}

// For the export: every picture inside the file, as well as how the collages are put together.
export async function exportShelf() {
  const read = (b: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = () => no(r.error); r.readAsDataURL(b); });
  const pictures = [];
  for (const p of shelf?.pictures ?? []) pictures.push({ ...p, image: await fileOf(p.path).then(read).catch(() => null) });
  return { pictures, collages: shelf?.collages ?? [] };
}

// ---------- paper ----------
export const PAPERS: Record<string, { bg: string; en: string; es: string }> = {
  cream: { bg: "#EFE6DA", en: "Paper", es: "Papel" }, night: { bg: "#1A1310", en: "Night", es: "Noche" }, rust: { bg: "#AE4824", en: "Rust", es: "Óxido" },
  sage: { bg: "#8C9A7E", en: "Sage", es: "Salvia" }, dusk: { bg: "#6E6A8C", en: "Dusk", es: "Ocaso" },
};
// The collage as one picture, to keep or send.
export async function drawCollage(c: Collage, pictures: Picture[]): Promise<File> {
  const W = 1440, H = 1800, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!; g.fillStyle = (PAPERS[c.paper] ?? PAPERS.cream).bg; g.fillRect(0, 0, W, H);
  for (const i of c.items) {
    const p = pictures.find((x) => x.id === i.id); if (!p) continue;
    const im = await loadImage(await urlOf(p.path)), w = i.w * W, h = (w * p.h) / p.w;
    g.save(); g.translate(i.x * W, i.y * H); g.rotate((i.r * Math.PI) / 180);
    g.shadowColor = "rgba(20, 10, 5, .35)"; g.shadowBlur = 18; g.shadowOffsetY = 6; g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
  }
  return new File([await toBlob(cv, "image/png")], `diane-collage-${new Date().toLocaleDateString("en-CA")}.png`, { type: "image/png" });
}
