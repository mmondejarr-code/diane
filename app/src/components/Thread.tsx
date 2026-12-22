import { useState } from "react";
import { useVoice, canListen } from "../lib/voice";
import { answer, doneForNow } from "../lib/compose";
import LangSwitch from "./LangSwitch";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

// The exchange under an entry: Diane's replies and questions, your answers, and a box to answer her latest question.
export default function Thread({ entry, profile, onChange, error, dark }: {
  entry: Entry; profile: Profile | null; onChange: (e: Entry) => void; error?: string | null; dark?: boolean;
}) {
  const v = useVoice();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(!!error);
  const turns = entry.thread?.length ? entry.thread : entry.reply ? [{ who: "diane" as const, text: entry.reply, at: "" }] : [];

  async function send() {
    const text = v.text.trim();
    if (!text) return;
    if (v.listening) v.stop();
    setBusy(true); setFailed(false);
    const r = await answer(entry, text, profile);
    v.setText(""); setBusy(false); setFailed(!!r.error);
    onChange(r.entry);
  }

  return (
    <div className={"thread" + (dark ? " dark" : "")}>
      {turns.map((t, i) => <p key={i} className={t.who === "diane" ? "reply" : "you"}>{t.text}</p>)}
      {busy && <p className="listening">{t("Diane is reading…", "Diane está leyendo…")}</p>}
      {failed && <p className="reply quiet">{t("Saved. I can't answer right now, but I have it.", "Guardado. Ahorita no puedo contestar, pero ya lo tengo.")}</p>}
      {entry.asking && !busy && (
        <div className="answer">
          <textarea value={v.text} onChange={(e) => v.setText(e.target.value)} rows={3} placeholder={t("Your answer…", "Tu respuesta…")} aria-label={t("Your answer", "Tu respuesta")} />
          <div className="row">
            {canListen && (
              <button className={"mic" + (v.listening ? " on" : "")} onClick={() => (v.listening ? v.stop() : v.start())} aria-label={v.listening ? t("Stop", "Detener") : t("Answer by voice", "Responder con la voz")}>
                {v.listening
                  ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
                  : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
              </button>
            )}
            {canListen && <LangSwitch disabled={v.listening} />}
            <button className="btn" onClick={send} disabled={!v.text.trim() || v.listening}>{t("Answer", "Responder")}</button>
            <button className="link" onClick={async () => onChange(await doneForNow(entry))}>{t("Done for now", "Por ahora es todo")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
