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
