import { demo } from "./db";
import { post } from "./compose";

export type License = "public_domain" | "licensed" | "own_notes";
export interface Source {
  id: string; created_at: string; title: string; author?: string; edition?: string; origin?: string;
  license: License; license_holder?: string; terms?: string; passages: number;
}
export interface Passage { title: string; author?: string | null; page?: number | null; text: string }

// ---- demo mode: the library lives in this browser ----
const KEY = "diane:library";
type Local = { sources: Source[]; passages: (Passage & { source_id: string; idx: number })[] };
const local = (): Local => { try { return JSON.parse(localStorage.getItem(KEY) ?? ""); } catch { return { sources: [], passages: [] }; } };
const save = (l: Local) => localStorage.setItem(KEY, JSON.stringify(l));

export async function isAdmin(): Promise<boolean> {
  if (demo) return true;
  try { return (await post("/api/library", { action: "whoami" })).admin === true; } catch { return false; }
}

export async function listSources(): Promise<Source[]> {
  if (demo) return local().sources;
  return (await post("/api/library", { action: "list" })).sources;
}

export async function deleteSource(id: string) {
  if (demo) { const l = local(); save({ sources: l.sources.filter((s) => s.id !== id), passages: l.passages.filter((p) => p.source_id !== id) }); return; }
  await post("/api/library", { action: "delete", id });
}

// Text out of a PDF, page by page, on this device. The PDF itself is never uploaded.
async function readPdf(file: File, progress: (s: string) => void): Promise<{ page: number; text: string }[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    progress(`Reading page ${i} of ${doc.numPages}…`);
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push({ page: i, text: c.items.map((it: any) => (it.str ?? "") + (it.hasEOL ? "\n" : " ")).join("") });
  }
  return pages;
}

// Passages of about 1,200 characters, broken at paragraph or sentence ends, each keeping its starting page.
export function split(pages: { page: number | null; text: string }[], size = 1200) {
  const out: { idx: number; page: number | null; text: string }[] = [];
  let buf = "", at: number | null = null;
  const flush = () => { const t = buf.replace(/\s+/g, " ").trim(); if (t.length > 40) out.push({ idx: out.length, page: at, text: t }); buf = ""; at = null; };
  for (const p of pages) {
    for (const piece of p.text.split(/(?<=[.!?…»”"])\s+|\n{2,}/)) {
      if (at === null) at = p.page;
      buf += piece + " ";
      if (buf.length >= size) flush();
    }
  }
  flush();
  return out;
}

export async function addBook(file: File | null, pasted: string, meta: Omit<Source, "id" | "created_at" | "passages">, progress: (s: string) => void): Promise<Source> {
  const pages = file
    ? file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf") ? await readPdf(file, progress) : [{ page: null, text: await file.text() }]
    : [{ page: null, text: pasted }];
  const passages = split(pages);
  if (!passages.length) throw new Error("I couldn't find any text in that. Scanned PDFs need OCR first.");
  progress(`Indexing ${passages.length} passages…`);

  if (demo) {
    const l = local();
    const source: Source = { ...meta, id: crypto.randomUUID(), created_at: new Date().toISOString(), passages: passages.length };
    try { save({ sources: [source, ...l.sources], passages: [...l.passages, ...passages.map((p) => ({ ...p, source_id: source.id, title: meta.title, author: meta.author }))] }); }
    catch { throw new Error("Too big to keep in demo mode. It will fit once Diane is online."); }
    return source;
  }
  const { source } = await post("/api/library", { action: "add_source", source: meta });
  for (let i = 0; i < passages.length; i += 100) {
    progress(`Indexing passages ${i + 1} to ${Math.min(i + 100, passages.length)} of ${passages.length}…`);
    await post("/api/library", { action: "add_passages", source_id: source.id, passages: passages.slice(i, i + 100), total: i + 100 >= passages.length ? passages.length : undefined });
  }
  return { ...source, passages: passages.length };
}

// Demo mode only: the same keyword match the server does, run on this device.
export function searchLocal(q: string, n = 4): Passage[] {
  if (!demo) return [];
  const words = [...new Set(q.toLowerCase().match(/\p{L}{5,}/gu) ?? [])].slice(0, 14);
  if (!words.length) return [];
  return local().passages
    .map((p) => { const t = p.text.toLowerCase(); return { p, score: words.filter((w) => t.includes(w)).length }; })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, n)
    .map(({ p }) => ({ title: p.title, author: p.author, page: p.page, text: p.text }));
}
