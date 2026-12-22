import { useRef, useState } from "react";
import Mirror from "./Mirror";
import Thread from "./Thread";
import LangSwitch from "./LangSwitch";
import { useVoice, canListen } from "../lib/voice";
import { saveAndAsk } from "../lib/compose";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

// Speak (or write) one entry, save it, then show Diane's reply.
export default function Capture({ kind, profile, onSaved, dark }: { kind: Entry["kind"]; profile: Profile | null; onSaved: (e: Entry) => void; dark?: boolean }) {
  const v = useVoice();
  const [writing, setWriting] = useState(!canListen);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<{ entry: Entry; error: string | null } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  async function save() {
    const text = v.text.trim();
    if (!text) return;
    setBusy(true); setLast(null);
    const { entry, error } = await saveAndAsk(kind, text, profile);
    v.setText(""); setBusy(false); setWriting(!canListen);
    setLast({ entry, error });
    onSaved(entry);
  }

  function tap() {
    if (v.listening) { v.stop(); return; }
    setLast(null);
    if (!v.start()) { setWriting(true); setTimeout(() => area.current?.focus(), 50); }
  }

  const hasText = v.text.trim().length > 0;
  return (
    <section className={"capture" + (dark ? " dark" : "")}>
      <Mirror listening={v.listening} busy={busy} onClick={tap} />
      {canListen && !busy && <LangSwitch disabled={v.listening} />}
      {v.listening && <p className="listening">{t("Mm. I'm here.", "Mm. Aquí estoy.")}</p>}
      {(writing || hasText) && !busy && (
        <textarea ref={area} value={v.text} onChange={(e) => v.setText(e.target.value)} rows={4}
          placeholder={kind === "dream" ? t("The dream, as it comes…", "El sueño, como vaya saliendo…") : t("Say it, or type it…", "Dilo, o escríbelo…")} />
      )}
      {busy && <p className="listening">{t("Diane is reading…", "Diane está leyendo…")}</p>}
      <div className="row">
        {!writing && !hasText && !busy && <button className="link" onClick={() => { setWriting(true); setTimeout(() => area.current?.focus(), 50); }}>{t("Write instead", "Mejor escribo")}</button>}
        {hasText && !v.listening && !busy && <button className="btn" onClick={save}>{t("Save", "Guardar")}</button>}
      </div>
      {last && <Thread key={last.entry.id} entry={last.entry} profile={profile} error={last.error} dark={dark}
        onChange={(e) => { setLast({ entry: e, error: null }); onSaved(e); }} />}
    </section>
  );
}
