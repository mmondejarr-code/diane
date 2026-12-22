import { useEffect } from "react";
import { lastUser } from "../lib/device";
import { t } from "../lib/i18n";
import { useVoice } from "../lib/voice";

// No connection when opening. You can still get it down: it waits here as today's draft, ready to save when you're back.
export default function Offline({ onRetry }: { onRetry: () => void }) {
  useEffect(() => { addEventListener("online", onRetry); return () => removeEventListener("online", onRetry); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="page trouble">
      <h1>{t("I can't reach your journal.", "No alcanzo tu diario.")}</h1>
      <p>{t("It's still there. The connection isn't.", "Sigue ahí. La que se fue es la conexión.")}</p>
      {lastUser() && <Meanwhile />}
      <button className="btn" onClick={onRetry}>{t("Try again", "Intentar otra vez")}</button>
    </main>
  );
}
function Meanwhile() {
  const v = useVoice("day");
  return (
    <>
      <textarea className="field" rows={5} value={v.text} onChange={(e) => v.setText(e.target.value)} placeholder={t("Meanwhile, write it here…", "Mientras, escríbelo aquí…")} aria-label={t("A note for later", "Una nota para después")} />
      {v.text.trim() && <p className="fine">{t("I'm keeping it on this phone. Save it from Today when we're back.", "Lo guardo en este teléfono. Cuando volvamos, guárdalo desde Hoy.")}</p>}
    </>
  );
}
