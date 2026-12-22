import { useEffect, useState } from "react";
import type { Entry } from "./db";
import { findPatterns, type Kind, type Pattern } from "./findings";
import { ui } from "./i18n";
import type { Chart } from "./sky";

type Found = Record<Kind, Pattern[]>;
let worker: Worker | null | undefined, asked = 0;
const waiting = new Map<number, (f: Found | null) => void>();
function crew(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("./count.worker.ts", import.meta.url), { type: "module", name: "ui:" + ui }); // it has no storage of its own: the language goes in its name
    worker.onmessage = (ev) => { waiting.get(ev.data.id)?.(ev.data.found); waiting.delete(ev.data.id); };
    worker.onerror = () => { worker = null; waiting.forEach((done) => done(null)); waiting.clear(); };
  } catch { worker = null; }
  return worker;
}

let last: { entries: Entry[]; chart?: Chart | null; found: Promise<Found> } | null = null;
// The patterns in these entries, counted off the main thread; asking twice about the same entries counts once.
export function countPatterns(entries: Entry[], chart?: Chart | null): Promise<Found> {
  if (last && last.entries === entries && last.chart === chart) return last.found;
  const w = crew();
  const found = !w ? Promise.resolve().then(() => findPatterns(entries, chart)) : new Promise<Found | null>((done) => {
    const id = ++asked; waiting.set(id, done);
    w.postMessage({ id, chart, entries: entries.map(({ id, created_at, kind, sky, signals }) => ({ id, created_at, kind, sky, signals })) }); // not the words themselves
  }).then((f) => f ?? findPatterns(entries, chart));
  last = { entries, chart, found };
  return found;
}
// null until counted. While new entries are being counted, the previous answer stays up.
export function usePatterns(entries: Entry[], chart: Chart | null | undefined, ready: boolean): Found | null {
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    if (!ready) return;
    let live = true; countPatterns(entries, chart).then((f) => live && setFound(f));
    return () => { live = false; };
  }, [entries, chart, ready]);
  return found;
}
