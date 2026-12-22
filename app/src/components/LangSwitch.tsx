import { useState } from "react";
import { LANGS, voiceLang, setVoiceLang } from "../lib/voice";
import { t } from "../lib/i18n";

// Which language the microphone listens for. Tap to switch.
export default function LangSwitch({ disabled }: { disabled?: boolean }) {
  const [lang, setLang] = useState(voiceLang());
  const i = Math.max(0, LANGS.findIndex((l) => l.code === lang));
  const next = LANGS[(i + 1) % LANGS.length];
  return (
    <button className="lang" disabled={disabled} onClick={() => { setVoiceLang(next.code); setLang(next.code); }}
      aria-label={t(`Listening in ${LANGS[i].label === "ES" ? "Spanish" : "English"}. Switch to ${next.label === "ES" ? "Spanish" : "English"}`, `Escuchando en ${LANGS[i].label === "ES" ? "español" : "inglés"}. Cambiar a ${next.label === "ES" ? "español" : "inglés"}`)}>
      {LANGS.map((l) => <span key={l.code} className={l.code === LANGS[i].code ? "on" : ""}>{l.label}</span>)}
    </button>
  );
}
