import { useState } from "react";
import Mirror from "../components/Mirror";
import { demo, sendPasswordReset, signInWithEmail, signInWithGoogle } from "../lib/db";
import { t } from "../lib/i18n";

// Google sign-in shows only once it is turned on in Supabase (Authentication → Providers → Google) and VITE_GOOGLE_LOGIN=on in Vercel.
const GOOGLE = import.meta.env.VITE_GOOGLE_LOGIN === "on";

export default function Welcome({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState(false);
  const [create, setCreate] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function reset(form: HTMLFormElement | null) {
    const email = String(new FormData(form!).get("email") || "");
    if (!email) return setErr(t("Type your email first.", "Primero escribe tu correo."));
    const e = await sendPasswordReset(email);
    setErr(e); if (!e) setNote(t("Check your email for a link to set a new password.", "Revisa tu correo: ahí va un enlace para poner una contraseña nueva."));
  }

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const e = await signInWithEmail(String(f.get("email")), String(f.get("password")), create);
    if (e) setErr(e); else onIn();
  }

  return (
    <main className={"welcome" + (email ? " open" : "")}>
      <div className="welcome-title">
        <Mirror listening={false} onClick={() => setEmail(true)} />
        <h1>Diane</h1>
        <p>{t("A journal that listens, and reads your days against the sky.", "Un diario que escucha y lee tus días contra el cielo.")}</p>
      </div>
      <div className="welcome-actions">
        {!email ? (
          <div className="welcome-step" key="door">
            <button className="btn pill" onClick={() => setEmail(true)}>{t("Come in", "Pasa")}</button>
            {GOOGLE && <button className="btn pill ghost" onClick={signInWithGoogle}>{t("Continue with Google", "Continuar con Google")}</button>}
          </div>
        ) : (
          <form onSubmit={submit} className="email-form welcome-step" key={create ? "new" : "back"}>
            <p className="welcome-say">{create ? t("First time? Tell me where to find you.", "¿Primera vez? Dime dónde encontrarte.") : t("Welcome back. Remind me who you are.", "Qué bueno que volviste. Recuérdame quién eres.")}</p>
            <label className="field"><span>{t("Your email", "Tu correo")}</span>
              <input name="email" type="email" required autoComplete="email" autoFocus />
            </label>
            <label className="field"><span>{create ? t("A password, eight letters or more", "Una contraseña, de ocho letras o más") : t("Your password", "Tu contraseña")}</span>
              <input name="password" type="password" required minLength={8} autoComplete={create ? "new-password" : "current-password"} />
            </label>
            {err && <p className="err">{err}</p>}
            {note && <p className="fine">{note}</p>}
            <button className="btn pill">{create ? t("Begin", "Empezar") : t("Open my journal", "Abrir mi diario")}</button>
            <div className="welcome-links">
              <button type="button" className="link" onClick={() => { setErr(null); setCreate(!create); }}>{create ? t("I've been here before", "Ya he estado aquí") : t("I'm new here", "Es mi primera vez")}</button>
              {!create && <button type="button" className="link" onClick={(e) => reset(e.currentTarget.form)}>{t("Forgot it?", "¿La olvidaste?")}</button>}
            </div>
          </form>
        )}
        {demo && <p className="fine">{t("Demo mode: everything stays on this device.", "Modo de prueba: todo se queda en este dispositivo.")}</p>}
      </div>
    </main>
  );
}
