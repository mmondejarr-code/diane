import { shownText } from "../lib/unglue";
import { useEffect, useMemo, useState } from "react";
import { moonLines, writeMoonLines } from "../lib/compose";
import { useShelf } from "../lib/pictures";
import Moon from "../components/Moon";
import type { Entry } from "../lib/db";
import { lunarCycle } from "../lib/sky";
import { locale, phase, sign, t } from "../lib/i18n";

type Show = "all" | "day" | "dream" | "asked";
// "sueno" finds "sueño", "mama" finds "mamá".
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Your search and what you had open are still there when you come back from an entry.
const kept = { q: "", show: "all" as Show, flipped: new Set<string>(), all: new Set<string>() };

// Entries in chapters, one per lunar cycle (new moon to new moon), newest first; days inside each chapter.
export default function Entries({ entries, total, whole }: { entries: Entry[]; total: number; whole: boolean }) {
  const shelf = useShelf();
  const [q, setQ] = useState(kept.q);
  const [show, setShow] = useState<Show>(kept.show);
  const [flipped, setFlipped] = useState(kept.flipped);
  const [all, setAll] = useState(kept.all);
  Object.assign(kept, { q, show, flipped, all });
  const flip = (set: Set<string>, k: string) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };

  const shown = useMemo(() => {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
      if (show === "day" && e.kind === "dream") return false;
      if (show === "dream" && e.kind !== "dream") return false;
      if (show === "asked" && !e.asking) return false;
      if (!words.length) return true;
      const hay = plain([shownText(e), e.reply, ...(e.thread ?? []).map((x) => x.text), ...(e.signals ? [...e.signals.themes, ...e.signals.people, ...e.signals.places, ...e.signals.symbols, ...e.signals.body] : []), e.place?.name]
        .filter(Boolean).join(" "));
      return words.every((w) => hay.includes(w));
    });
  }, [entries, q, show]);

  const chapters = useMemo(() => {
    const out: { key: string; title: string; range: string; now: boolean; days: [string, Entry[]][] }[] = [];
    const today = lunarCycle(new Date()).start.getTime();
    for (const e of shown) {
      const c = lunarCycle(new Date(e.created_at));
      const key = c.start.toISOString();
      let ch = out.find((x) => x.key === key);
      if (!ch) {
        const d = (x: Date) => x.toLocaleDateString(locale, { month: "short", day: "numeric" });
        ch = { key, now: c.start.getTime() === today, days: [],
          title: t(`The ${sign(c.fullSign)} full moon`, `La luna llena en ${sign(c.fullSign)}`),
          range: `${d(c.start)} – ${d(c.end)}` };
        out.push(ch);
      }
      const d0 = new Date(e.created_at).toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" });
      const day = d0[0].toUpperCase() + d0.slice(1);
      const last = ch.days[ch.days.length - 1];
      if (last && last[0] === day) last[1].push(e); else ch.days.push([day, [e]]);
    }
    return out;
  }, [shown]);

  // Diane's sentence for each finished moon, written once and kept.
  const [lines, setLines] = useState(moonLines());
  useEffect(() => {
    if (!whole) return; // a moon half loaded would get half a sentence
    const done = new Map<string, { key: string; title: string; entries: Entry[] }>();
    const today = lunarCycle(new Date()).start.getTime();
    for (const e of entries) {
      const c = lunarCycle(new Date(e.created_at)); if (c.start.getTime() === today) continue;
      const key = c.start.toISOString();
      if (!done.has(key)) done.set(key, { key, title: `The ${c.fullSign} full moon`, entries: [] });
      done.get(key)!.entries.push(e);
    }
    writeMoonLines([...done.values()]).then(setLines).catch(() => {});
  }, [entries.length, whole]); // eslint-disable-line react-hooks/exhaustive-deps

  const FILTERS: [Show, string][] = [["all", t("All", "Todo")], ["day", t("Days", "Días")], ["dream", t("Dreams", "Sueños")], ["asked", t("Diane asked", "Diane preguntó")]];

  return (
    <main className="page entries">
      <p className="lab">{total === 1 ? t("1 entry", "1 entrada") : t(`${total} entries`, `${total} entradas`)}</p>
      <h1>{t("Entries", "Entradas")}</h1>
      {shelf && entries.length > 0 && <a className="link sticker-link" href="#stickers">{t("Stickers and collages ›", "Stickers y collages ›")}</a>}
      {entries.length === 0 ? (
        <div className="empty">
          <p>{t("Nothing yet. I'm listening.", "Nada todavía. Te escucho.")}</p>
          <a className="btn" href="#today">{t("Make the first entry", "Haz la primera entrada")}</a>
        </div>
      ) : (
        <>
          <div className="find">
            <input type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder={t("Search your entries", "Busca en tus entradas")} aria-label={t("Search", "Buscar")} />
            <div className="filters" role="group">
              {FILTERS.map(([k, label]) => <button key={k} className={show === k ? "on" : ""} aria-pressed={show === k} onClick={() => setShow(k)}>{label}</button>)}
            </div>
          </div>
          {!whole && <p className="sub">{t("Fetching the older ones…", "Voy por las más antiguas…")}</p>}
          {whole && chapters.length === 0 && <p className="sub">{t("Nothing matches.", "No hay nada con eso.")}</p>}
          {chapters.map((ch, ci) => {
            // This moon starts open and older moons folded to one line; a tap turns either around. Searching opens them all.
            const starts = ch.now || (ci === 0 && !chapters.some((c) => c.now));
            const isOpen = q.trim() !== "" || starts !== flipped.has(ch.key);
            const n = ch.days.reduce((k, d) => k + d[1].length, 0);
            let left = all.has(ch.key) ? Infinity : 8;
            return (
              <section key={ch.key} className={"chapter" + (isOpen ? "" : " closed")}>
                <button className="chapter-head" onClick={() => setFlipped(flip(flipped, ch.key))} aria-expanded={isOpen}>
                  <h2>{ch.now ? t("This moon", "Esta luna") : ch.title}<span className="arrow" aria-hidden>›</span></h2>
                  <span>{ch.now ? `${ch.title} · ` : ""}{ch.range} · {n === 1 ? t("1 entry", "1 entrada") : t(`${n} entries`, `${n} entradas`)}</span>
                </button>
                {!ch.now && lines[ch.key] && <p className="moonline">{lines[ch.key]}</p>}
                {isOpen && ch.days.map(([day, list]) => {
                  if (left <= 0) return null;
                  const shownHere = list.slice(0, left); left -= shownHere.length;
                  return (
                    <div key={day} className="day">
                      <h3>{day}</h3>
                      {shownHere.map((e) => (
                        <a key={e.id} href={"#entry/" + e.id} className={"entry " + e.kind}>
                          <div className="meta">
                            <Moon phase={e.sky.moonPhase} size={16} label={phase(e.sky.phase)} />
                            <span>{new Date(e.created_at).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}{e.kind === "dream" ? t(" · dream", " · sueño") : ""} · {t("moon in", "luna en")} {sign(e.sky.moonSign)}{e.place?.name ? ` · ${e.place.name}` : ""}</span>
                          </div>
                          <p className="text">{shownText(e)}</p>
                          {e.asking && <p className="asked">{t("Diane asked you something ›", "Diane te preguntó algo ›")}</p>}
                        </a>
                      ))}
                    </div>
                  );
                })}
                {isOpen && n > 8 && !all.has(ch.key) && <button className="link more" onClick={() => setAll(flip(all, ch.key))}>{t(`Show all ${n}`, `Ver las ${n}`)}</button>}
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
