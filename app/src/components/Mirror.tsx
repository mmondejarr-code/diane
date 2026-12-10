// The talk button. It breathes while Diane listens.
export default function Mirror({ listening, busy, onClick }: { listening: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button className={"mirror" + (listening ? " on" : "") + (busy ? " busy" : "")} onClick={onClick}
      aria-label={listening ? "Stop and save" : "Speak to Diane"} disabled={busy}>
      {listening
        ? <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
        : <svg viewBox="0 0 24 24" width="38" height="38" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
    </button>
  );
}
