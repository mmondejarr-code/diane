import { useEffect, useRef, useState, type ReactNode } from "react";
import { unglue } from "../lib/unglue";
import Mirror from "./Mirror";
import Thread from "./Thread";
import LangSwitch from "./LangSwitch";
import { useVoice, canListen } from "../lib/voice";
import { addWhere, askDiane, forgetFrom, saveEntry, type Patch } from "../lib/compose";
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
  // Throwing away what you just said takes two taps, so a slip doesn't lose it.
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const k = setTimeout(() => setSure(false), 4000); return () => clearTimeout(k); }, [sure]);
  function discard() {
    if (!sure) return setSure(true);
    v.reset(); setSure(false); setFailed(false); nextId.current = null; setWriting(!canListen);
  }
  async function removeSaved() {
    if (!last || !confirm(t("Delete this entry? This can't be undone.", "¿Borrar esta entrada? No se puede deshacer."))) return;
    try { await deleteEntry(last.id); forgetFrom(last.id, last.created_at); onDeleted(last.id); setLastId(null); }
    catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }

  async function save() {
    if (busy) return;
    setBusy(true); setFailed(false); setLastId(null);
    try {
      const text = (await v.complete()).trim();
      if (!text) return;
      nextId.current ??= crypto.randomUUID();
      const entry = await saveEntry(nextId.current, kind, text, profile);
      nextId.current = null;
      v.reset(); setWriting(!canListen); setUnfold(false);
      onSaved(entry);
      askDiane(entry, profile, onPatch);
      addWhere(entry.id).then((where) => where && onPatch(entry.id, where));
      setLastId(entry.id);
    } catch (e) { console.error(e); setFailed(true); } // the words stay in the box, and in the draft
    finally { setBusy(false); }
  }

  function tap() {
    if (v.listening) { v.stop(); return; }
    if (v.settling) return;
    setLastId(null); setFailed(false);
    if (!v.start()) { setWriting(true); setTimeout(() => area.current?.focus(), 50); }
  }

  // While you speak, keep the newest words in view: the box follows the end of the text.
  const pill = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const a = area.current; if (!v.listening) return;
    if (a) a.scrollTop = a.scrollHeight;
    // and the page keeps the end of the box and the "listening" pill above the menu
    const b = pill.current?.getBoundingClientRect();
    if (b && b.bottom > innerHeight - 90) pill.current!.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [v.text, v.listening]);

  const hasText = v.text.trim().length > 0;
  // A long telling lifts the sheet: the greeting folds away and the words get the room.
  const long = v.text.length > 260 && !busy;
  const talking = v.listening || hasText || busy;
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
      {(writing || hasText) && !busy && (
        <div className="said"><textarea ref={area} className={v.listening ? "hearing" : ""} value={v.text} readOnly={v.listening || v.settling} onChange={(e) => v.setText(e.target.value)} rows={4}
          placeholder={kind === "dream" ? t("The dream, as it comes…", "El sueño, como vaya saliendo…") : t("Say it, or type it…", "Dilo, o escríbelo…")} /></div>
      )}
      {busy && <p className="listening">{t("Saving…", "Guardando…")}</p>}
      {v.listening && (
        <button ref={pill} className="still" onClick={tap} aria-label={t("Listening. Tap to stop", "Escuchando. Toca para parar")}>
          <span className="dot" />{t("Listening · tap to stop", "Escuchando · toca para parar")}
        </button>
      )}
      {failed && !busy && <p className="err unsaved" role="alert">{t("It didn't save. Your words are still here; try again.", "No se guardó, inténtalo otra vez. Tus palabras siguen aquí.")}</p>}
      <div className="row">
        {!writing && !hasText && !busy && <button className="link" onClick={() => { setWriting(true); setTimeout(() => area.current?.focus(), 50); }}>{t("Write instead", "Mejor escribo")}</button>}
        {hasText && !v.listening && !busy && <>
          <button className={"link" + (sure ? " danger" : "")} onClick={discard}>{sure ? t("Delete it all?", "¿Borrar todo?") : t("Delete", "Borrar")}</button>
          <button className="btn" onClick={save}>{failed ? t("Try again", "Reintentar") : t("Save", "Guardar")}</button>
        </>}
      </div>
      {last && !busy && (
        <button className={"said kept" + (fold ? " folded" : "")} onClick={() => setUnfold(true)} disabled={!fold}>
          <span>{unglue(said)}</span>
          {fold && <small>{t(`${words} words · tap to read all`, `${words} palabras · toca para leer todo`)}</small>}
        </button>
      )}
      {last && !busy && <button className="link quiet-del" onClick={removeSaved}>{t("Delete entry", "Borrar entrada")}</button>}
      {last && <Thread key={last.id} entry={last} profile={profile} onPatch={onPatch} dark={dark} />}
    </section>
  );
}
