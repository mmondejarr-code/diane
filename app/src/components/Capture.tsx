import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { shownText } from "../lib/unglue";
import { glide } from "../lib/motion";
import Mirror from "./Mirror";
import Crop from "./Crop";
import Photos from "./Photos";
import { device } from "../lib/device";
import { addPhoto, deletePhotosOf, useShelf } from "../lib/pictures";
import Thread from "./Thread";
import LangSwitch from "./LangSwitch";
import { useVoice, canListen } from "../lib/voice";
import { addWhere, askDiane, forgetFrom, placeChoice, readPage, saveEntry, setPlaceChoice, type Patch } from "../lib/compose";
import { deleteEntry, type Entry, type Profile } from "../lib/db";
import { t } from "../lib/i18n";

// Speak (or write) one entry, save it, then show Diane's reply.
// `head` (the greeting) sits under the mirror and folds away while you speak.
export default function Capture({ kind, profile, entries, onSaved, onPatch, onDeleted, dark, head }: { kind: Entry["kind"]; profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void; onPatch: Patch; onDeleted: (id: string) => void; dark?: boolean; head?: ReactNode }) {
  const v = useVoice(kind);
  const [writing, setWriting] = useState(!canListen);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  const last = entries.find((e) => e.id === lastId); // gone from the list means deleted: nothing left to show
  const nextId = useRef<string | null>(null);
  const [unfold, setUnfold] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // From a paper diary: photograph the page, check what was read, and file it under the day it was written.
  const today = new Date().toLocaleDateString("en-CA"), DAY = "draft:day:" + kind;
  const [day, setDayState] = useState<string | null>(() => device.get<string | null>(DAY, null)); // null when this isn't from a page
  const setDay = (d: string | null) => { setDayState(d); if (d) device.set(DAY, d); else device.del(DAY); };
  const [pages, setPages] = useState<File[]>([]);
  const [keepPages, setKeepPages] = useState(true);
  const [reading, setReading] = useState<string | null>(null);
  const [pageErr, setPageErr] = useState<string | null>(null);
  const [explain, setExplain] = useState(false);
  const pick = useRef<HTMLInputElement>(null), shelf = useShelf();
  function fromPage() { if (device.get("pages-ok", false)) pick.current?.click(); else setExplain(true); }
  // Each photo is cropped first, then they're all read, in order.
  const [crop, setCrop] = useState<{ files: File[]; at: number; cut: File[] } | null>(null);
  function chosen(list: FileList | null) {
    const files = [...(list ?? [])].slice(0, 6); if (pick.current) pick.current.value = "";
    if (files.length) setCrop({ files, at: 0, cut: [] });
  }
  function cropped(f: File | null) {
    if (!crop) return;
    const cut = f ? [...crop.cut, f] : crop.cut;
    if (crop.at + 1 < crop.files.length) return setCrop({ ...crop, at: crop.at + 1, cut });
    setCrop(null); read(cut);
  }
  async function read(files: File[]) {
    if (!files.length) return;
    device.set("pages-ok", true); setExplain(false); setPageErr(null); setLastId(null);
    let found = "", got = v.text.trim();
    for (const [i, f] of files.entries()) {
      setReading(files.length > 1 ? t(`Reading your handwriting, page ${i + 1} of ${files.length}…`, `Leyendo tu letra, página ${i + 1} de ${files.length}…`) : t("Reading your handwriting…", "Leyendo tu letra…"));
      try {
        const p = await readPage(f);
        if (!p.text) { setPageErr(t("I can't find any writing on that page. More light, closer, and straight from above.", "No encuentro nada escrito en esa página. Con más luz, más cerca y desde arriba.")); continue; }
        got = got ? got + "\n\n" + p.text : p.text; found ||= p.date;
        v.setText(got); setPages((ps) => [...ps, f]); // each page is kept as it arrives
        setDay(found || day || today);
      } catch (e: any) { console.error(e); setPageErr(e?.message ?? t("That page didn't come through. Try again.", "Esa página no pasó, inténtalo otra vez.")); break; }
    }
    setReading(null); if (got) setWriting(true);
  }
  // Throwing away what you just said takes two taps, so a slip doesn't lose it.
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const k = setTimeout(() => setSure(false), 4000); return () => clearTimeout(k); }, [sure]);
  function discard() {
    if (!sure) return setSure(true);
    v.reset(); setDay(null); setPages([]); setPageErr(null); setSure(false); setFailed(false); nextId.current = null; setWriting(!canListen);
  }
  async function removeSaved() {
    if (!last || !confirm(t("Delete this entry? This can't be undone.", "¿Borrar esta entrada? No se puede deshacer."))) return;
    try { await deletePhotosOf(last.id); await deleteEntry(last.id); forgetFrom(last.id, last.created_at); onDeleted(last.id); setLastId(null); }
    catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }

  const where = (id: string) => addWhere(id).then((p) => p && onPatch(id, p));
  const [asksPlace, setAsksPlace] = useState(placeChoice() === null);
  function place(on: boolean) { setPlaceChoice(on); setAsksPlace(false); if (on && last) where(last.id); }

  // The keyboard only opens if the box is there and focused within the same tap.
  function write() { flushSync(() => setWriting(true)); area.current?.focus(); }

  async function save() {
    if (busy) return;
    setBusy(true); setFailed(false); setLastId(null);
    try {
      const text = (await v.complete()).trim();
      if (!text) return;
      nextId.current ??= crypto.randomUUID();
      const past = day && day < today ? new Date(day + "T12:00") : undefined; // the page says the day, not the hour
      const entry = await saveEntry(nextId.current, kind, text, profile, past);
      nextId.current = null;
      v.reset(); setWriting(!canListen); setUnfold(false);
      onSaved(entry);
      askDiane(entry, profile, onPatch);
      if (keepPages && shelf) for (const f of pages) await addPhoto(f, entry.id).catch((e) => { console.error(e); setPageErr(t("The entry is saved, but the photo of the page isn't. You can add it below.", "La entrada se guardó, pero la foto de la página no. Puedes agregarla abajo.")); });
      setDay(null); setPages([]);
      if (placeChoice() && !past) where(entry.id); // today's weather says nothing about another day
      setLastId(entry.id);
    } catch (e) { console.error(e); setFailed(true); } // the words stay in the box, and in the draft
    finally { setBusy(false); }
  }

  function tap() {
    if (v.listening) { v.stop(); return; }
    if (v.settling) return;
    setLastId(null); setFailed(false);
    if (!v.start()) write();
  }

  // While you speak, keep the newest words in view: the box follows the end of the text.
  const pill = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const a = area.current; if (!v.listening) return;
    if (a) a.scrollTop = a.scrollHeight;
    // and the page keeps the end of the box and the "listening" pill above the menu
    const b = pill.current?.getBoundingClientRect();
    if (b && b.bottom > innerHeight - 90) pill.current!.scrollIntoView({ block: "end", behavior: glide() });
  }, [v.text, v.listening]);
  // Once there's something to save, Save is on screen, above the menu (or the keyboard, when it's up).
  const actions = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (v.listening || !v.text.trim()) return;
    const k = setTimeout(() => {
      const b = actions.current?.getBoundingClientRect(), vv = window.visualViewport; if (!b) return;
      const typing = !!vv && vv.height < innerHeight - 120, over = b.bottom - (typing ? vv!.offsetTop + vv!.height - 8 : innerHeight - 90);
      if (over > 0) scrollBy({ top: over, behavior: glide() });
    }, 650); // after the sheet has settled
    return () => clearTimeout(k);
  }, [v.listening, !v.text.trim()]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasText = v.text.trim().length > 0;
  // A long telling lifts the sheet: the greeting folds away and the words get the room.
  // Writing does the same from the start, so the box and Save stay above the menu and the keyboard.
  // And it stays up for her reply: nothing drops back down just because you saved.
  const long = busy || !!last || !!reading || explain || v.text.length > 260 || (writing && (canListen || hasText));
  const talking = v.listening || hasText || busy || !!reading;
  useEffect(() => {
    document.documentElement.toggleAttribute("data-lift", long);
    return () => document.documentElement.removeAttribute("data-lift");
  }, [long]);
  const said = last?.text ?? "", words = said.split(/\s+/).filter(Boolean).length, fold = words > 60 && !unfold;
  return (
    <section className={"capture" + (dark ? " dark" : "") + (talking ? " talking" : "") + (long ? " long" : "")}>
      <Mirror listening={v.listening} busy={busy} onClick={tap} />
      {head && <div className="head">{head}</div>}
      {canListen && !busy && <LangSwitch disabled={v.listening || v.settling} />}
      {v.listening && !hasText && <p className="listening">{t("Mm. I'm here.", "Mm. Aquí estoy.")}</p>}
      {(writing || hasText) && !busy && !(reading && !hasText) && (
        <div className="said"><textarea ref={area} className={v.listening ? "hearing" : ""} value={v.text} readOnly={v.listening || v.settling} onChange={(e) => v.setText(e.target.value)} rows={4}
          placeholder={kind === "dream" ? t("The dream, as it comes…", "El sueño, como vaya saliendo…") : t("Say it, or type it…", "Dilo, o escríbelo…")} /></div>
      )}
      {reading && <p className="listening" role="status">{reading}</p>}
      {busy && <p className="listening">{t("Saving…", "Guardando…")}</p>}
      {v.listening && (
        <button ref={pill} className="still" onClick={tap} aria-label={t("Listening. Tap to stop", "Escuchando. Toca para parar")}>
          <span className="dot" />{t("Listening · tap to stop", "Escuchando · toca para parar")}
        </button>
      )}
      {day && hasText && !busy && !reading && (
        <div className="from-page">
          <p className="check-it">{t("Check it before saving: I can misread. [?] is where I couldn't tell.", "Revísalo antes de guardar: puedo leer mal. [?] es donde no entendí.")}</p>
          <div className="group">
            <label className="set"><span>{t("Written on", "Escrito el")}</span><input type="date" value={day} min="1900-01-01" max={today} onChange={(e) => { const d = e.target.value; if (d && d <= today) setDay(d); }} /></label>
            {shelf && pages.length > 0 && (
              <div className="set"><span>{pages.length > 1 ? t("Keep the photos", "Guardar las fotos") : t("Keep the photo", "Guardar la foto")}</span>
                <div className="seg" role="group" aria-label={t("Keep the photo", "Guardar la foto")}>{([[true, t("Yes", "Sí")], [false, t("No", "No")]] as const).map(([k, l]) => <button key={l} className={keepPages === k ? "on" : ""} aria-pressed={keepPages === k} onClick={() => setKeepPages(k)}>{l}</button>)}</div>
              </div>
            )}
            <button className="set link-row" onClick={fromPage}>{t("Add another page", "Agregar otra página")}<span aria-hidden>›</span></button>
          </div>
        </div>
      )}
      {pageErr && !reading && <p className="err unsaved" role="alert">{pageErr}</p>}
      {explain && (
        <aside className="note where" role="group">
          <p className="lab accent">{t("From your paper diary", "De tu diario de papel")}</p>
          <p>{t("Photograph the page and I'll copy it out for you to check. The photo goes to Claude to be read, like your entries do.", "Tómale una foto a la página y yo la copio para que la revises. La foto se manda a Claude para leerla, igual que tus entradas.")}</p>
          <div className="row start"><button className="link" onClick={() => pick.current?.click()}>{t("Choose the photo", "Elegir la foto")}</button><button className="link" onClick={() => setExplain(false)}>{t("Not now", "Ahora no")}</button></div>
        </aside>
      )}
      <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => chosen(e.target.files)} />
      {crop && <Crop key={crop.at} file={crop.files[crop.at]} at={crop.at + 1} of={crop.files.length} onDone={cropped} onSkip={() => cropped(null)} onCancel={() => setCrop(null)} />}
      {failed && !busy && <p className="err unsaved" role="alert">{t("It didn't save. Your words are still here; try again.", "No se guardó, inténtalo otra vez. Tus palabras siguen aquí.")}</p>}
      {v.trouble && !v.listening && <p className="fine trouble-mic" role="alert">{v.trouble}</p>}
      <div className={"row" + (day && hasText ? " stacked" : "")} ref={actions}>
        {!writing && !hasText && !busy && !reading && <button className="way" onClick={write}><i><svg viewBox="0 0 24 24" aria-hidden><path d="M4 20l1.2-4.6L16.4 4.2a1.6 1.6 0 0 1 2.3 0l1.1 1.1a1.6 1.6 0 0 1 0 2.3L8.6 18.8 4 20ZM14.4 6.2l3.4 3.4" /></svg></i>{t("Write instead", "Mejor escribo")}</button>}
        {!v.listening && !busy && !reading && !explain && !hasText && <button className="way" onClick={fromPage}><i><svg viewBox="0 0 24 24" aria-hidden><path d="M7.5 7h9M7.5 11h9M7.5 15h5M3 7V4.5A1.5 1.5 0 0 1 4.500 3H7M17 3h2.500A1.500 1.500 0 0 1 21 4.500V7M21 17v2.500a1.500 1.500 0 0 1-1.500 1.500H17M7 21H4.500A1.500 1.500 0 0 1 3 19.500V17" /></svg></i>{t("Photo of a page", "Foto de una página")}</button>}
        {writing && canListen && !hasText && !busy && <button className="link" onClick={() => setWriting(false)}>{t("Never mind", "Mejor no")}</button>}
        {hasText && !v.listening && !busy && !reading && <>
          <button className={"link" + (sure ? " danger" : "")} onClick={discard}>{sure ? t("Delete it all?", "¿Borrar todo?") : t("Delete", "Borrar")}</button>
          <button className="btn" onClick={save}>{failed ? t("Try again", "Reintentar") : t("Save", "Guardar")}</button>
        </>}
      </div>
      {last && !busy && (
        <button className={"said kept" + (fold ? " folded" : "")} onClick={() => setUnfold(true)} disabled={!fold}>
          <span>{last && shownText(last)}</span>
          {fold && <small>{t(`${words} words · tap to read all`, `${words} palabras · toca para leer todo`)}</small>}
        </button>
      )}
      {last && !busy && <button className="link quiet-del" onClick={removeSaved}>{t("Delete entry", "Borrar entrada")}</button>}
      {last && <Thread key={last.id} entry={last} profile={profile} onPatch={onPatch} dark={dark} />}
      {last && <Photos entry={last.id} />}
      {last && asksPlace && (
        <aside className="note where" role="group">
          <p className="lab accent">{t("One question, once", "Una pregunta, una sola vez")}</p>
          <p>{t("Shall I note the city and the weather with each entry? Your phone will ask you too. You can change it in Settings.", "¿Anoto también la ciudad y el clima en cada entrada? Tu teléfono también te va a preguntar. Se cambia en Ajustes.")}</p>
          <div className="row start"><button className="link" onClick={() => place(true)}>{t("Yes, note it", "Sí, anótalo")}</button><button className="link" onClick={() => place(false)}>{t("No", "No")}</button></div>
        </aside>
      )}
    </section>
  );
}
