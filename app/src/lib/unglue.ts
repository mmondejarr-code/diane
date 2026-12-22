// iPhone dictation hands text over in pieces with no space between them, and capitalizes each new piece:
// "buenos díasA ver", "hacer miMi mejorIntento". This puts the space back, and where a piece repeats the
// word just before it ("mi" + "Mi mejor") keeps one. Applied when dictating and when showing older entries.
export function unglue(s: string): string {
  return s.replace(/(\p{Ll}+)(\p{Lu}\p{Ll}*)/gu, (m, a: string, b: string, at: number, all: string) => {
    // only at a word start: "díasA" yes, but leave "McDonald" alone
    if (at > 0 && /\p{Lu}/u.test(all[at - 1])) return m;
    if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) return b;
    return a.length === 1 ? m : `${a} ${b}`; // "iPhone", "eBay"
  });
}

// Join dictation pieces with one space between them, dropping a repeated word at the seam.
export function joinPieces(parts: string[]): string {
  let out = "";
  for (const raw of parts) {
    const p = raw.trim(); if (!p) continue;
    if (!out) { out = p; continue; }
    const last = out.match(/(\p{L}+)$/u)?.[1], first = p.match(/^(\p{L}+)/u)?.[1];
    if (last && first && last.toLocaleLowerCase() === first.toLocaleLowerCase()) out = out.slice(0, -last.length).trimEnd();
    out += (out ? " " : "") + p;
  }
  return unglue(out);
}
