import { useState } from "react";
import { demo, sendPasswordReset, signInWithEmail, signInWithGoogle } from "../lib/db";
import { t } from "../lib/i18n";

// Google sign-in shows only once it is turned on in Supabase (Authentication → Providers → Google) and VITE_GOOGLE_LOGIN=on in Vercel.
const GOOGLE = import.meta.env.VITE_GOOGLE_LOGIN === "on";

// The app icon's star (after the big star of the Marseille Star card), drawn so it stays sharp.
const Star = () => (
  <svg className="door-star" viewBox="-200 -200 400 400" aria-hidden>
    <g fill="#E0623F"><path d="M0-193L24 0 0 193-24 0Z" /><path d="M-193 0L0-24 193 0 0 24Z" />
      <path d="M0-134L24 0 0 134-24 0Z" transform="rotate(45)" /><path d="M0-134L24 0 0 134-24 0Z" transform="rotate(-45)" /></g>
    <circle r="41" fill="#F2D9B8" />
  </svg>
);

export default function Welcome({ onIn, notice }: { onIn: () => Promise<void>; notice?: string | null }) {
  const [create, setCreate] = useState(false);
  const [err, setErr] = useState<string | null>(notice ?? null);
  const [busy, setBusy] = useState(false);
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
    setBusy(true); setErr(null); setNote(null);
    try {
      const r = await signInWithEmail(String(f.get("email")), String(f.get("password")), create);
      if (r.error) setErr(r.error);
      else if (r.confirm) { setCreate(false); setNote(t("Check your email to confirm your account, then come back and sign in.", "Revisa tu correo para confirmar tu cuenta y luego entra aquí.")); }
      else await onIn();
    } catch { setErr(t("That didn't work. Try again.", "No se pudo. Inténtalo otra vez.")); }
    setBusy(false);
  }

  return (
    <main className="page welcome">
      <Star />
      <form onSubmit={submit} method="post" className="email-form" key={create ? "new" : "back"}>
        <p className="welcome-say">{create ? t("Hi, I'm Diane.", "Hola, soy Diane.") : t("Welcome back.", "Qué bueno que volviste.")}</p>
        {/* "username" is what the phone looks for next to a password; with "email" it offers contacts, not the saved sign-in. */}
        <input className="field" id="email" name="email" type="email" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={t("Email", "Correo")} aria-label={t("Email", "Correo")} />
        <input className="field" id="password" name="password" type="password" required minLength={create ? 8 : undefined} autoComplete={create ? "new-password" : "current-password"}
          placeholder={create ? t("Password, eight or more", "Contraseña, ocho o más") : t("Password", "Contraseña")} aria-label={t("Password", "Contraseña")} />
        {err && <p className="err" role="alert">{err}</p>}
        {note && <p className="door-note" role="status">{note}</p>}
        <button className="btn wide" disabled={busy}>{busy ? t("One moment…", "Un momento…") : create ? t("Begin", "Empezar") : t("Open Diane", "Abrir Diane")}</button>
        {GOOGLE && <button type="button" className="btn wide ghost" onClick={signInWithGoogle}>{t("Continue with Google", "Continuar con Google")}</button>}
        <p className="small">
          {create ? t("Been here before? ", "¿Ya has estado aquí? ") : t("New here? ", "¿Primera vez? ")}
          <button type="button" className="inline" onClick={() => { setErr(null); setNote(null); setCreate(!create); }}>{create ? t("Sign in", "Entra") : t("Start here", "Empieza aquí")}</button>
          {!create && <> · <button type="button" className="inline" onClick={(e) => reset(e.currentTarget.form)}>{t("Forgot it?", "¿La olvidaste?")}</button></>}
        </p>
      </form>
      {demo && <p className="fine">{t("Demo mode: everything stays on this device.", "Modo de prueba: todo se queda en este dispositivo.")}</p>}
    </main>
  );
}
