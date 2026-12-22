import { t } from "../lib/i18n";

// The obsidian mirror: Diane's presence. The ember breathes; it quickens while she listens.
export default function Mirror({ listening, busy, onClick }: { listening: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <div className={"mirror-wrap" + (listening ? " on" : "") + (busy ? " busy" : "")}>
      <svg viewBox="0 0 220 220" aria-hidden className="mirror-ring">
        <circle cx="110" cy="110" r="108" fill="none" stroke="currentColor" strokeWidth=".7" />
        <circle cx="110" cy="110" r="101" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="0.8 7.13" opacity=".5" />
        <circle cx="110" cy="110" r="94" fill="none" stroke="#C08A2B" strokeWidth="1" />
        <path d="M110 0 L113 7 L110 5 L107 7 Z M110 220 L113 213 L110 215 L107 213 Z M0 110 L7 107 L5 110 L7 113 Z M220 110 L213 107 L215 110 L213 113 Z" fill="#B0301C" />
      </svg>
      <button className={"mirror" + (listening ? " on" : "") + (busy ? " busy" : "")} onClick={onClick}
        aria-label={listening ? t("Stop listening", "Dejar de escuchar") : t("Speak to Diane", "Háblale a Diane")} disabled={busy}>
        {listening && <span className="ripple" />}
        <span className="ember" />
        <span className="glint" />
      </button>
    </div>
  );
}
