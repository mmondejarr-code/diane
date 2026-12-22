// iPhone dictation hands text over in pieces with no space between them, and capitalizes each new piece:
// "buenos díasA ver", "hacer miMi mejorIntento". This puts the space back, and where a piece repeats the
// word just before it ("mi" + "Mi mejor") keeps one. Applied when dictating and when showing older entries, never to what you typed.
export function unglue(s: string): string {
  return s.replace(/(\p{Ll}+)(\p{Lu}\p{Ll}*)/gu, (m, a: string, b: string, at: number, all: string) => {
    // only at a word start: "díasA" yes, but leave "McDonald" alone
    if (at > 0 && /\p{Lu}/u.test(all[at - 1])) return m;
    if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) return b;
    return a.length === 1 ? m : `${a} ${b}`; // "iPhone", "eBay"
  });
}

// Entries saved before dictation was mended on the way in are mended when shown. Newer ones are shown exactly as written.
export const shownText = (e: { text: string; created_at: string }) => (e.created_at < "2026-12-23" ? unglue(e.text) : e.text);

// Join dictation pieces with one space between them, dropping a repeated word at the seam.
// `base` is what was already in the box, perhaps typed: it is never touched, beyond that seam.
export function joinPieces(base: string, pieces: string[]): string {
  let out = base.trimEnd();
  for (const raw of pieces) {
    const p = unglue(raw.trim()); if (!p) continue;
    if (!out) { out = p; continue; }
    const last = out.match(/(\p{L}+)$/u)?.[1], first = p.match(/^(\p{L}+)/u)?.[1];
    if (last && first && last.toLocaleLowerCase() === first.toLocaleLowerCase()) out = out.slice(0, -last.length).trimEnd();
    out += (out ? " " : "") + p;
  }
  return out;
}
