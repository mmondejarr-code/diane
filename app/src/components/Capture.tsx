import { useRef, useState } from "react";
import Mirror from "./Mirror";
import { useVoice, canListen } from "../lib/voice";
import { saveAndAsk } from "../lib/compose";
import type { Entry, Profile } from "../lib/db";

// Speak (or write) one entry, save it, then show Diane's reply.
export default function Capture({ kind, profile, onSaved, dark }: { kind: Entry["kind"]; profile: Profile | null; onSaved: (e: Entry) => void; dark?: boolean }) {
  const v = useVoice();
  const [writing, setWriting] = useState(!canListen);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ text: string; error?: boolean } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  async function save() {
    const text = v.text.trim();
    if (!text) return;
    setBusy(true); setReply(null);
    const { entry, error } = await saveAndAsk(kind, text, profile);
    v.setText(""); setBusy(false); setWriting(!canListen);
    setReply(error ? { text: "Saved. I can't answer right now, but I have it.", error: true } : { text: entry.reply ?? "" });
    onSaved(entry);
  }

  function tap() {
    if (v.listening) { v.stop(); return; }
    if (!v.start()) { setWriting(true); setTimeout(() => area.current?.focus(), 50); }
  }

  const hasText = v.text.trim().length > 0;
  return (
    <section className={"capture" + (dark ? " dark" : "")}>
      <Mirror listening={v.listening} busy={busy} onClick={tap} />
      {v.listening && <p className="listening">Mm. I'm here.</p>}
      {(writing || hasText) && !busy && (
        <textarea ref={area} value={v.text} onChange={(e) => v.setText(e.target.value)} rows={4}
          placeholder={kind === "dream" ? "The dream, as it comes…" : "Say it, or type it…"} />
      )}
      {busy && <p className="listening">Diane is reading…</p>}
      <div className="row">
        {!writing && !hasText && !busy && <button className="link" onClick={() => { setWriting(true); setTimeout(() => area.current?.focus(), 50); }}>Write instead</button>}
        {hasText && !v.listening && !busy && <button className="btn red" onClick={save}>Save</button>}
      </div>
      {reply && <p className={"reply" + (reply.error ? " quiet" : "")}>{reply.text}</p>}
    </section>
  );
}
