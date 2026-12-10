// The obsidian mirror: Diane's presence. The ember breathes; it quickens while she listens.
export default function Mirror({ listening, busy, onClick }: { listening: boolean; busy?: boolean; onClick: () => void }) {
  return (
    <button className={"mirror" + (listening ? " on" : "") + (busy ? " busy" : "")} onClick={onClick}
      aria-label={listening ? "Stop and save" : "Speak to Diane"} disabled={busy}>
      <span className="ember" />
      {listening && <span className="ripple" />}
    </button>
  );
}
