import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useVoice, canListen } from "../lib/voice";
import { answer, askDiane, doneForNow, pendingRead, watchWriting, writingFor, type Patch } from "../lib/compose";
import LangSwitch from "./LangSwitch";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

// The exchange under an entry: Diane's replies and questions, your answers, and a box to answer her latest question.
export default function Thread({ entry, profile, onPatch, dark }: { entry: Entry; profile: Profile | null; onPatch: Patch; dark?: boolean }) {
  const v = useVoice("answer:" + entry.id);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);     // saved, but Diane couldn't answer
  const [unsaved, setUnsaved] = useState(false);   // your answer itself didn't save
  const live = useRef(true);
  const turns = entry.thread?.length ? entry.thread : entry.reply ? [{ who: "diane" as const, text: entry.reply, at: "" }] : [];
  const waiting = turns[turns.length - 1]?.who !== "diane"; // your words are the last ones here
  const words = useSyncExternalStore(watchWriting, () => writingFor(entry.id));
  const coming = waiting && !!words;               // her reply, still being written
  const shown = coming ? [...turns, { who: "diane" as const, text: words, at: "" }] : turns;

  function wait(p: Promise<{ error: string | null }>) {
    setBusy(true); setFailed(false);
    p.then((r) => { if (live.current) { setBusy(false); setFailed(!!r.error); } });
  }
  useEffect(() => { live.current = true; const p = pendingRead(entry.id); if (p) wait(p); return () => { live.current = false; }; }, [entry.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send() {
    setBusy(true); setUnsaved(false); setFailed(false);
    try {
      const text = (await v.complete()).trim();
      if (!text) return;
      const p = answer(entry, text, profile, (id, patch) => { if (patch.thread?.at(-1)?.who === "you") v.reset(); onPatch(id, patch); });
      const r = await p;
      if (live.current) setFailed(!!r.error);
    } catch { if (live.current) setUnsaved(true); }
    finally { if (live.current) setBusy(false); }
  }
  async function enough() { try { await doneForNow(entry, onPatch); } catch { setUnsaved(true); } }

  return (
    <div className={"thread" + (dark ? " dark" : "")}>
      {shown.map((t, i) => <p key={i} className={t.who === "diane" ? "reply" : "you"}>{t.text}</p>)}
      {busy && !coming && <p className="listening">{t("Diane is reading…", "Diane está leyendo…")}</p>}
      {failed && <p className="reply quiet">{t("Saved. I can't answer right now, but I have it.", "Guardado. Ahorita no puedo contestar, pero ya lo tengo.")}</p>}
      {waiting && !busy && <button className="link ask-again" onClick={() => wait(askDiane(entry, profile, onPatch))}>{t("Ask Diane to read it", "Pedirle a Diane que la lea")}</button>}
      {unsaved && !busy && <p className="err unsaved" role="alert">{t("It didn't save. Try again.", "No se guardó, inténtalo otra vez.")}</p>}
      {v.trouble && <p className="fine" role="alert">{v.trouble}</p>}
      {entry.asking && !busy && (
        <div className="answer">
          <textarea value={v.text} readOnly={v.listening || v.settling} onChange={(e) => v.setText(e.target.value)} rows={3} placeholder={t("Your answer…", "Tu respuesta…")} aria-label={t("Your answer", "Tu respuesta")} />
          <div className="row">
            {canListen && (
              <button className={"mic" + (v.listening ? " on" : "")} onClick={() => (v.listening ? v.stop() : v.start())} aria-label={v.listening ? t("Stop", "Detener") : t("Answer by voice", "Responder con la voz")}>
                {v.listening
                  ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
                  : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
              </button>
            )}
            {canListen && <LangSwitch disabled={v.listening} />}
            <button className="btn" onClick={send} disabled={!v.text.trim()}>{t("Answer", "Responder")}</button>
            <button className="link" onClick={enough}>{t("Done for now", "Por ahora es todo")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
