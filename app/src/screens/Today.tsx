import Capture from "../components/Capture";
import Moon from "../components/Moon";
import type { Entry, Profile } from "../lib/db";
import { useEffect, useMemo, useState } from "react";
import { glide } from "../lib/motion";
import { countPatterns } from "../lib/counting";
import { daysUntil, moonSignAt, skyAt, turnsFrom } from "../lib/sky";
import { arrived, type Letter } from "../lib/letters";
import { quip, unanswered } from "../lib/quips";
import { strengthWord } from "../lib/findings";
import { currentNote, dismissNote, maybeNote } from "../lib/compose";
import { todaysReading, type Patch, type Reading } from "../lib/compose";
import { aspect, locale, phase, planet, sign, t, ui } from "../lib/i18n";

// The eclipse note from sky.ts ("Total lunar eclipse in 2 days") in Spanish.
const ECL: Record<string, string> = { Penumbral: "penumbral", Partial: "parcial", Total: "total", Annular: "anular", Hybrid: "híbrido" };
export function eclipseText(e: string) {
  if (ui !== "es") return e;
  const m = e.match(/^(\w+) (lunar|solar) eclipse (.*)$/);
  if (!m) return e;
  const days = (n: string) => (n === "1" ? "1 día" : n + " días");
  const when = m[3] === "today" ? "hoy" : m[3].replace(/^in (\d+) days?$/, (_, n) => "en " + days(n)).replace(/^(\d+) days? ago$/, (_, n) => "hace " + days(n));
  return `Eclipse ${m[2]} ${ECL[m[1]] ?? m[1].toLowerCase()} ${when}`;
}

function skyLine(): string {
  const s = skyAt();
  const lit = Math.round(s.illumination * 100);
  const full = daysUntil(s.nextFull), nw = daysUntil(s.nextNew);
  const span = (n: number) => n === 0 ? t("less than a day", "menos de un día") : n === 1 ? t("1 day", "1 día") : n + t(" days", " días");
  const next = full <= nw ? t(`Full in ${span(full)}`, `Llena en ${span(full)}`) : t(`New in ${span(nw)}`, `Nueva en ${span(nw)}`);
  const retro = s.retrograde.length ? " " + t(`${s.retrograde.join(" and ")} retrograde.`, `${s.retrograde.map(planet).join(" y ")} retrógrado${s.retrograde.length > 1 ? "s" : ""}.`) : "";
  return t(`${s.phase} in ${s.moonSign}, ${lit}% lit. ${next}.${retro}`, `${phase(s.phase)} en ${sign(s.moonSign)}, ${lit}% iluminada. ${next}.${retro}`);
}

// The moon in everyday words: how far the next full or new moon is, and what the sign it's in is about.
const SIGN_SENSE: Record<string, string> = {
  Aries: "the sign of starting things", Taurus: "the sign of comfort and the body", Gemini: "the sign of talk and curiosity",
  Cancer: "the sign of home and feelings", Leo: "the sign of play and being seen", Virgo: "the sign of order and care",
  Libra: "the sign of balance and other people", Scorpio: "the sign of depth and what's hidden", Sagittarius: "the sign of adventure and big ideas",
  Capricorn: "the sign of work and structure", Aquarius: "the sign of friends and the new", Pisces: "the sign of dreams and letting go",
};
const SIGN_SENSE_ES: Record<string, string> = {
  Aries: "el signo de empezar cosas", Taurus: "el signo del gusto y el cuerpo", Gemini: "el signo de la conversación y la curiosidad",
  Cancer: "el signo de la casa y los sentimientos", Leo: "el signo del juego y de dejarse ver", Virgo: "el signo del orden y el cuidado",
  Libra: "el signo del equilibrio y los demás", Scorpio: "el signo de lo profundo y lo escondido", Sagittarius: "el signo de la aventura y las grandes ideas",
  Capricorn: "el signo del trabajo y la estructura", Aquarius: "el signo de los amigos y lo nuevo", Pisces: "el signo de los sueños y de soltar",
};
function moonCountdown(full: string, fresh: string, now: Date) {
  const days = (iso: string) => { const d = new Date(iso); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); };
  const isFull = days(full) <= days(fresh), n = isFull ? days(full) : days(fresh);
  const name = isFull ? t("Full moon", "Luna llena") : t("New moon", "Luna nueva"), at = new Date(isFull ? full : fresh);
  // On the day itself: the hour, and the sign it happens in, which may not be the one she's in this morning.
  if (n <= 0) { const clock = at.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }), where = moonSignAt(at), late = at.getHours() >= 18; return t(`${name} in ${where} ${late ? "tonight" : "today"}, ${clock}`, `${name} en ${sign(where)} ${late ? "esta noche" : "hoy"}, ${clock}`); }
  return n === 1 ? t(`${name} tomorrow`, `${name} mañana`) : t(`${name} in ${n} days`, `${name} en ${n} días`);
}

export default function Today({ profile, entries, whole, onSaved, onPatch, onDeleted, letters, notice, onNotice }: { letters: Letter[] | null; notice?: string | null; onNotice?: () => void; profile: Profile | null; entries: Entry[]; whole: boolean; onSaved: (e: Entry) => void; onPatch: Patch; onDeleted: (id: string) => void }) {
  const now = new Date();
  const s = skyAt(now, profile?.chart);
  const h = now.getHours();
  const hello = h < 5 ? t("Hello", "Hola") : h < 12 ? t("Good morning", "Buenos días") : h < 19 ? t("Good afternoon", "Buenas tardes") : t("Good evening", "Buenas noches");
  const turns = turnsFrom(now);
  // Her line is chosen when you arrive and stays put: it doesn't change under you because you just saved something.
  const line = useMemo(() => ({ text: quip(now, s, entries, profile), about: unanswered(entries, now) }), [now.toDateString(), h]); // eslint-disable-line react-hooks/exhaustive-deps
  const [reading, setReading] = useState<Reading | null | "loading">("loading");
  const [more, setMore] = useState(false);
  const [readErr, setReadErr] = useState<string | null>(null);
  useEffect(() => {
    if (!profile?.chart) return setReading(null);
    let live = true; setReading("loading"); setReadErr(null);
    todaysReading(profile, entries).then((r) => live && setReading(r)).catch((e) => { if (live) { setReading(null); setReadErr(e?.message ?? t("unknown error", "error desconocido")); } });
    return () => { live = false; };
  }, [profile?.chart?.utc, now.toDateString()]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Tell me more" lifts the sheet over the sky; the moon shrinks into the corner to make room.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-lift", more);
    if (more) window.scrollTo({ top: 0, behavior: glide() });
  }, [more]);
  useEffect(() => () => document.documentElement.removeAttribute("data-lift"), []);
  // Now and then she leaves a note of her own, about something she noticed.
  const [note, setNote] = useState<string | null>(currentNote());
  useEffect(() => {
    if (!profile || !whole) return;
    const finds = async () => { const f = await countPatterns(entries, profile.chart); return [...f.waking, ...f.dream, ...f.bridge].flatMap((p) => p.findings.filter((x) => x.strength >= 2).map((x) => `${p.shown}: ${x.text} (${strengthWord(x.strength)})`)).slice(0, 6); };
    maybeNote(entries, finds, profile.name.trim().split(/\s+/)[0]).then(setNote).catch(() => {});
  }, [entries.length, whole]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="page today">
      <Capture kind="day" profile={profile} entries={entries} onPatch={onPatch} onSaved={onSaved} onDeleted={onDeleted} head={<>
        <p className="lab">{moonCountdown(turns.full, turns.fresh, now)}</p>
        <h1>{hello}{profile ? `, ${profile.name.trim().split(/\s+/)[0]}` : ""}.</h1>
        <p className="sub">{line.about ? <a href={"#entry/" + line.about.id}>{line.text}</a> : line.text}</p>
      </>} />
      {letters?.filter((l) => arrived(l) && !l.opened_at).map((l) => (
        <a key={l.id} className="entry letter arrived" href={"#later/" + l.id}>
          <span className="seal" aria-hidden />
          <span><b>{t("A note from you", "Una nota tuya")}</b><small>{t("Written on ", "Escrita el ")}{new Date(l.created_at).toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric" })}</small><i>{t("Open it ›", "Abrirla ›")}</i></span>
        </a>
      ))}
      {notice && (
        <aside className="note" role="status">
          <p className="lab accent">{t("About that link", "Sobre ese enlace")}</p>
          <p>{notice}</p>
          <button className="note-x" onClick={onNotice} aria-label={t("Close", "Cerrar")}>×</button>
        </aside>
      )}
      {/* What the sky means for this person comes first; the raw positions sit under it as fine print. */}
      <section className={"reading" + (more ? " open" : "")} id="sky" aria-label={t("Your sky today", "Tu cielo hoy")}>
        <h2 className="reading-label">{t("Your sky today", "Tu cielo hoy")}</h2>
        {reading === "loading" && profile?.chart && <p className="reading-wait">{t("Diane is reading your sky. Slowly, for effect.", "Diane está leyendo tu cielo. Despacio, para darle drama.")}</p>}
        {readErr && <p className="reading-wait quiet">{t("Your sky reading didn't come through:", "Tu lectura del cielo no llegó:")} {readErr}</p>}
        {reading && reading !== "loading" && <p className="reading-text">{reading.line}</p>}
        {reading && reading !== "loading" && more && <>
          <p className="reading-more">{reading.more}</p>
          <div className="why">
            <p className="sky">{skyLine()}{s.eclipse ? ` ${eclipseText(s.eclipse)}.` : ""}</p>
            {s.transits?.[0] && <p className="sky">{t(`${s.transits[0].planet} ${s.transits[0].aspect} your natal ${s.transits[0].natal}.`, `${planet(s.transits[0].planet)} ${aspect(s.transits[0].aspect)} tu ${planet(s.transits[0].natal)} natal.`)}</p>}
            <a className="link" href="#moon">{t("How the moon works ›", "Cómo funciona la luna ›")}</a>
            {reading.sources.length > 0 && <p className="reading-src">{t("From", "De")} {reading.sources.map((s) => `“${s}”`).join(", ")}</p>}
          </div>
        </>}
        {reading && reading !== "loading" && <button className="link reading-open" onClick={() => setMore(!more)}>{more ? t("Back to today", "Volver a hoy") : t("Tell me more ›", "Cuéntame más ›")}</button>}
      </section>
      {h < 11 && <a className="dreamlink" href="#dream">{t("Did you dream? Tell me before it fades ›", "¿Soñaste? Cuéntame antes de que se borre ›")}</a>}
      {letters && <a className="dreamlink" href="#later">{t("Leave a note for your future self ›", "Déjale una nota a tu yo del futuro ›")}</a>}
      {/* Last, so when it arrives late it pushes nothing. */}
      {note && (
        <aside className="note">
          <p className="lab accent">{t("A note from Diane", "Una nota de Diane")}</p>
          <p>{note}</p>
          <button className="note-x" onClick={() => { dismissNote(); setNote(null); }} aria-label={t("Put the note away", "Guardar la nota")}>×</button>
        </aside>
      )}
    </main>
  );
}
