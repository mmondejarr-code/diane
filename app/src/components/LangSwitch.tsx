import { useState } from "react";
import { LANGS, voiceLang, setVoiceLang } from "../lib/voice";

// Which language the microphone listens for. Tap to switch.
export default function LangSwitch({ disabled }: { disabled?: boolean }) {
  const [lang, setLang] = useState(voiceLang());
  const i = Math.max(0, LANGS.findIndex((l) => l.code === lang));
  const next = LANGS[(i + 1) % LANGS.length];
  return (
    <button className="lang" disabled={disabled} onClick={() => { setVoiceLang(next.code); setLang(next.code); }}
      aria-label={`Listening in ${LANGS[i].label === "ES" ? "Spanish" : "English"}. Switch to ${next.label === "ES" ? "Spanish" : "English"}`}>
      {LANGS.map((l) => <span key={l.code} className={l.code === LANGS[i].code ? "on" : ""}>{l.label}</span>)}
    </button>
  );
}
