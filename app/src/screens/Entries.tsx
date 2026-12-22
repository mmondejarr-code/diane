import { useMemo, useState } from "react";
import Moon from "../components/Moon";
import type { Entry } from "../lib/db";
import { lunarCycle } from "../lib/sky";
import { locale, phase, sign, t } from "../lib/i18n";

type Show = "all" | "day" | "dream" | "asked";

// Entries in chapters, one per lunar cycle (new moon to new moon), newest first; days inside each chapter.
export default function Entries({ entries }: { entries: Entry[] }) {
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
      if (show === "day" && e.kind === "dream") return false;
      if (show === "dream" && e.kind !== "dream") return false;
      if (show === "asked" && !e.asking) return false;
      if (!words.length) return true;
      const hay = [e.text, e.reply, ...(e.thread ?? []).map((x) => x.text), ...(e.signals ? [...e.signals.themes, ...e.signals.people, ...e.signals.places, ...e.signals.symbols, ...e.signals.body] : []), e.place?.name]
        .filter(Boolean).join(" ").toLowerCase();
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

  const FILTERS: [Show, string][] = [["all", t("All", "Todo")], ["day", t("Days", "Días")], ["dream", t("Dreams", "Sueños")], ["asked", t("Diane asked", "Diane preguntó")]];

  return (
    <main className="page entries">
      <h1>{t("Entries", "Entradas")}</h1>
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
              {FILTERS.map(([k, label]) => <button key={k} className={show === k ? "on" : ""} onClick={() => setShow(k)}>{label}</button>)}
            </div>
          </div>
          {chapters.length === 0 && <p className="sub">{t("Nothing matches.", "No hay nada con eso.")}</p>}
          {chapters.map((ch) => (
            <section key={ch.key} className="chapter">
              <header className="chapter-head">
                <h2>{ch.now ? t("This moon", "Esta luna") : ch.title}</h2>
                <span>{ch.now ? `${ch.title} · ${ch.range}` : ch.range} · {((n) => n === 1 ? t("1 entry", "1 entrada") : t(`${n} entries`, `${n} entradas`))(ch.days.reduce((n, d) => n + d[1].length, 0))}</span>
              </header>
              {ch.days.map(([day, list]) => (
                <div key={day} className="day">
                  <h3>{day}</h3>
                  {list.map((e) => (
                    <a key={e.id} href={"#entry/" + e.id} className={"entry " + e.kind}>
                      <div className="meta">
                        <Moon phase={e.sky.moonPhase} size={22} label={phase(e.sky.phase)} />
                        <span>{new Date(e.created_at).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}{e.kind === "dream" ? t(" · dream", " · sueño") : ""} · {phase(e.sky.phase)} {t("in", "en")} {sign(e.sky.moonSign)}{e.weather ? ` · ${e.weather.tempC}°` : ""}{e.place?.name ? ` · ${e.place.name}` : ""}</span>
                      </div>
                      <p className="text">{e.text}</p>
                      {e.reply && <p className="reply">{e.reply}</p>}
                      {e.asking && <p className="asked">{t("Diane asked you something ›", "Diane te preguntó algo ›")}</p>}
                    </a>
                  ))}
                </div>
              ))}
            </section>
          ))}
        </>
      )}
      <footer className="foot">
        <a className="link" href="#you">{t("Settings", "Ajustes")}</a>
      </footer>
    </main>
  );
}
