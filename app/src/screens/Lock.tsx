import { useEffect, useState } from "react";
import { checkPin, lockSettings, unlockWithFaceId } from "../lib/lock";
import { signOut } from "../lib/db";
import { t } from "../lib/i18n";

// Shown when Diane opens, and when she comes back after a while away.
export default function Lock({ onOpen }: { onOpen: () => void }) {
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const face = !!lockSettings()?.credentialId;

  async function tryFace() { if (await unlockWithFaceId()) onOpen(); }
  useEffect(() => { if (face) tryFace(); }, []);

  async function press(d: string) {
    const next = (pin + d).slice(0, 6);
    setPin(next); setWrong(false);
    if (next.length >= 4 && (await checkPin(next))) onOpen();
    else if (next.length === 6) { setWrong(true); setPin(""); }
  }

  return (
    <main className="dream lock">
      <h1>Diane</h1>
      <p className="sub">{wrong ? t("Not quite. Again.", "Casi. Otra vez.") : t("It's you? Show me.", "¿Eres tú? Demuéstramelo.")}</p>
      <div className="dots" aria-label={t(`${pin.length} digits entered`, `${pin.length} dígitos escritos`)}>{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={i < pin.length ? "on" : ""} />)}</div>
      <div className="pad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} onClick={() => press(d)}>{d}</button>)}
        {face ? <button className="face" onClick={tryFace} aria-label={t("Unlock with Face ID", "Desbloquear con Face ID")}>Face ID</button> : <span />}
        <button onClick={() => press("0")}>0</button>
        <button className="face" onClick={() => setPin(pin.slice(0, -1))} aria-label={t("Delete", "Borrar")}>⌫</button>
      </div>
      <button className="link" onClick={async () => { if (confirm(t("Forgot your PIN? Sign out, then sign in again to set a new one.", "¿Olvidaste tu PIN? Cierra sesión y vuelve a entrar para poner uno nuevo."))) { localStorage.removeItem("diane:lock"); await signOut(); location.reload(); } }}>{t("Forgot your PIN?", "¿Olvidaste tu PIN?")}</button>
    </main>
  );
}
