import { useEffect, useRef, useState } from "react";
import LangSwitch from "../components/LangSwitch";
import type { Profile } from "../lib/db";
import { arrived, dayOf, deleteLetter, localDay, markOpened, readLetter, sealLetter, type Letter } from "../lib/letters";
import { canListen, useVoice } from "../lib/voice";
import { locale, phase, sign, t } from "../lib/i18n";
import { skyAt, turnsFrom } from "../lib/sky";

const long = (d: Date) => d.toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric" });
const daysTo = (day: string) => Math.round((+dayOf(day) - +dayOf(localDay())) / 864e5);
const inDays = (day: string) => { const n = daysTo(day); return n === 1 ? t("tomorrow", "mañana") : t(`in ${n} days`, `en ${n} días`); };

// The days worth writing to: a new moon, a month, your birthday, a year.
function choices(profile: Profile | null): { key: string; label: string; day: string }[] {
  const now = new Date(), at = (y: number, m: number) => { const last = new Date(now.getFullYear() + y, now.getMonth() + m + 1, 0).getDate(); return localDay(new Date(now.getFullYear() + y, now.getMonth() + m, Math.min(now.getDate(), last), 12)); };
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const out = [{ key: "moon", label: t("Next new moon", "La próxima luna nueva"), day: localDay(new Date(turnsFrom(tomorrow).fresh)) }, { key: "month", label: t("In a month", "En un mes"), day: at(0, 1) }];
  if (profile?.birth_date) {
    const [, m, d] = profile.birth_date.split("-").map(Number);
    let b = new Date(now.getFullYear(), m - 1, d, 12); if (localDay(b) <= localDay()) b = new Date(now.getFullYear() + 1, m - 1, d, 12);
    out.push({ key: "birthday", label: t("My birthday", "Mi cumpleaños"), day: localDay(b) });
  }
  return [...out, { key: "year", label: t("In a year", "En un año"), day: at(1, 0) }];
}

interface Props { letters: Letter[]; profile: Profile | null; onChange: (f: (xs: Letter[]) => Letter[]) => void }

export default function Later({ letters, profile, onChange }: Props) {
  const v = useVoice("later");
  const picks = choices(profile);
  const [pick, setPick] = useState("year");
  const [own, setOwn] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sealed, setSealed] = useState<Letter | null>(null);
  const nextId = useRef<string | null>(null);
  const day = pick === "own" ? own : picks.find((p) => p.key === pick)?.day ?? "";

  async function seal() {
    if (busy) return;
    setErr(null);
    if (!day || Number.isNaN(+dayOf(day)) || day <= localDay()) return setErr(t("Pick a day after today. The future has standards.", "Elige un día después de hoy. El futuro tiene sus requisitos."));
    setBusy(true);
    try {
      const text = (await v.complete()).trim();
      if (!text) return;
      nextId.current ??= crypto.randomUUID();
      const l = await sealLetter(nextId.current, text, day);
      nextId.current = null; v.reset(); setSealed(l);
      onChange((xs) => [...xs.filter((x) => x.id !== l.id), l]);
      window.scrollTo(0, 0);
    } catch (e) { console.error(e); setErr(t("It didn't save. Your words are still here; try again.", "No se guardó, inténtalo otra vez. Tus palabras siguen aquí.")); }
    finally { setBusy(false); }
  }

  const waiting = letters.filter((l) => !arrived(l)).sort((a, b) => a.opens_on.localeCompare(b.opens_on));
  const here = letters.filter(arrived).sort((a, b) => b.opens_on.localeCompare(a.opens_on));
  return (
    <main className="page later">
      <a className="link back" href="#today">‹ {t("Today", "Hoy")}</a>
      <h1>{t("For your future self", "Para tu yo del futuro")}</h1>
      {sealed ? (
        <div className="empty" role="status">
          <span className="seal" aria-hidden />
          <p>{t(`Sealed until ${long(dayOf(sealed.opens_on))}. I won't peek.`, `Sellada hasta el ${long(dayOf(sealed.opens_on))}. No voy a espiar.`)}</p>
          <button className="link" onClick={() => setSealed(null)}>{t("Write another", "Escribir otra")}</button>
        </div>
      ) : (
        <>
          <p className="sub">{t("Say it now. Read it when you've forgotten you said it.", "Dilo ahora. Léelo cuando ya se te haya olvidado.")}</p>
          <div className="ask">
            <div className="answer">
              <textarea value={v.text} readOnly={v.listening || v.settling} onChange={(e) => v.setText(e.target.value)} rows={6} placeholder={t("Dear me…", "Para mí…")} aria-label={t("Your note", "Tu nota")} />
              {canListen && (
                <div className="row start">
                  <button className={"mic" + (v.listening ? " on" : "")} onClick={() => (v.listening ? v.stop() : v.start())} aria-label={v.listening ? t("Stop", "Detener") : t("Say it", "Decirla")}>
                    {v.listening ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
                      : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
                  </button>
                  <LangSwitch disabled={v.listening || v.settling} />
                </div>
              )}
              {v.trouble && <p className="fine" role="alert">{v.trouble}</p>}
            </div>
            <p className="lab plab">{t("Open it", "Ábrela")}</p>
            <div className="filters" role="group" aria-label={t("When to open it", "Cuándo abrirla")}>
              {[...picks, { key: "own", label: t("Another day", "Otro día") }].map((p) => <button key={p.key} className={pick === p.key ? "on" : ""} aria-pressed={pick === p.key} onClick={() => { setPick(p.key); setErr(null); }}>{p.label}</button>)}
            </div>
            {pick === "own" && <input className="own-day" type="date" value={own} min={localDay(new Date(Date.now() + 864e5))} onChange={(e) => { setOwn(e.target.value); setErr(null); }} aria-label={t("The day", "El día")} />}
            {day > localDay() && <p className="fine">{long(dayOf(day))}, {inDays(day)}.</p>}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn wide seal-it" onClick={seal} disabled={busy || !v.text.trim()}>{busy ? t("Sealing…", "Sellando…") : t("Seal it", "Sellarla")}</button>
          <p className="fine">{t("Once sealed, the app won't show it until that day, not even to you. It will be waiting on Today when you open Diane.", "Una vez sellada, la app no la muestra hasta ese día, ni siquiera a ti. Te va a esperar en Hoy cuando abras Diane.")}</p>
        </>
      )}

      {here.length > 0 && <>
        <p className="lab plab">{t("They've arrived", "Ya llegaron")}</p>
        {here.map((l) => (
          <a key={l.id} className="entry letter" href={"#later/" + l.id}>
            <span className={"seal" + (l.opened_at ? " broken" : "")} aria-hidden />
            <span><b>{t(`From ${long(new Date(l.created_at))}`, `Del ${long(new Date(l.created_at))}`)}</b><i>{l.opened_at ? t("Read it again ›", "Leerla otra vez ›") : t("Open it ›", "Abrirla ›")}</i></span>
          </a>
        ))}
      </>}
      {waiting.length > 0 && <>
        <p className="lab plab">{t("Still sealed", "Todavía selladas")}</p>
        {waiting.map((l) => <Sealed key={l.id} l={l} onGone={() => onChange((xs) => xs.filter((x) => x.id !== l.id))} />)}
      </>}
    </main>
  );
}

async function remove(l: Letter, sealed: boolean): Promise<boolean> {
  if (!confirm(sealed ? t("Delete this note without reading it? This can't be undone.", "¿Borrar esta nota sin leerla? No se puede deshacer.") : t("Delete this note? This can't be undone.", "¿Borrar esta nota? No se puede deshacer."))) return false;
  try { await deleteLetter(l.id); return true; }
  catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); return false; }
}
function Sealed({ l, onGone }: { l: Letter; onGone: () => void }) {
  return (
    <div className="entry letter">
      <span className="seal" aria-hidden />
      <span><b>{long(dayOf(l.opens_on))}</b><small>{t(`Opens ${inDays(l.opens_on)}`, `Se abre ${inDays(l.opens_on)}`)}</small></span>
      <button className="link quiet" onClick={async () => { if (await remove(l, true)) onGone(); }}>{t("Delete", "Borrar")}</button>
    </div>
  );
}

// One note, on or after its day.
export function LetterView({ letter: l, onChange }: { letter: Letter | undefined; onChange: Props["onChange"] }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const open = !!l && arrived(l);
  function read() {
    if (!l || !open) return;
    setFailed(false);
    readLetter(l.id).then((x) => {
      if (x === null) return setFailed(true);
      setText(x);
      if (!l.opened_at) markOpened(l.id).then((at) => onChange((xs) => xs.map((y) => (y.id === l.id ? { ...y, opened_at: at } : y)))).catch(() => {}); // it'll just say "open it" again
    }).catch(() => setFailed(true));
  }
  useEffect(read, [l?.id, open]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = <a className="link back" href="#later">‹ {t("For your future self", "Para tu yo del futuro")}</a>;
  if (!l) return <main className="page">{back}<p className="sub">{t("That note isn't here anymore.", "Esa nota ya no está.")}</p></main>;
  if (!open) return <main className="page">{back}<p className="sub">{t(`Nice try. It opens on ${long(dayOf(l.opens_on))}.`, `Buen intento. Se abre el ${long(dayOf(l.opens_on))}.`)}</p></main>;
  const at = new Date(l.created_at), s = skyAt(at);
  return (
    <main className="page entry-view">
      {back}
      <p className="when">{t(`You wrote this on ${long(at)}`, `Escribiste esto el ${long(at)}`)}</p>
      <p className="fine under">{t(`${s.phase} in ${s.moonSign}.`, `${phase(s.phase)} en ${sign(s.moonSign)}.`)}</p>
      {text !== null && <p className="letter-text">{text}</p>}
      {text === null && !failed && <p className="reading-wait">{t("Breaking the seal…", "Rompiendo el sello…")}</p>}
      {failed && <><p className="err" role="alert">{t("I couldn't open it. It's still safe.", "No la pude abrir. Sigue a salvo.")}</p><button className="link" onClick={read}>{t("Try again", "Intentar otra vez")}</button></>}
      {text !== null && <div className="row foot"><a className="link" href="#today">{t("Answer it in today's entry ›", "Contéstale en la entrada de hoy ›")}</a><button className="link danger" onClick={async () => { if (await remove(l, false)) { onChange((xs) => xs.filter((x) => x.id !== l.id)); location.hash = "later"; } }}>{t("Delete", "Borrar")}</button></div>}
    </main>
  );
}
