import { useState } from "react";
import { demo, sendPasswordReset, signInWithEmail, signInWithGoogle } from "../lib/db";

// Google sign-in shows only once it is turned on in Supabase (Authentication → Providers → Google) and VITE_GOOGLE_LOGIN=on in Vercel.
const GOOGLE = import.meta.env.VITE_GOOGLE_LOGIN === "on";

export default function Welcome({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState(false);
  const [create, setCreate] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function reset(form: HTMLFormElement | null) {
    const email = String(new FormData(form!).get("email") || "");
    if (!email) return setErr("Type your email first.");
    const e = await sendPasswordReset(email);
    setErr(e); if (!e) setNote("Check your email for a link to set a new password.");
  }

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const e = await signInWithEmail(String(f.get("email")), String(f.get("password")), create);
    if (e) setErr(e); else onIn();
  }

  return (
    <main className="welcome">
      <div className="welcome-title">
        <h1>Diane</h1>
        <p>A journal that listens, and reads your days against the sky.</p>
      </div>
      <div className="welcome-actions">
        {!email ? (
          <>
            {GOOGLE && <button className="btn light" onClick={signInWithGoogle}>Continue with Google</button>}
            <button className={"btn " + (GOOGLE ? "ghost" : "light")} onClick={() => setEmail(true)}>{GOOGLE ? "Use email and password" : "Sign in or create an account"}</button>
          </>
        ) : (
          <form onSubmit={submit} className="email-form">
            <input name="email" type="email" placeholder="Email" required autoComplete="email" />
            <input name="password" type="password" placeholder="Password" required minLength={8} autoComplete={create ? "new-password" : "current-password"} />
            {err && <p className="err">{err}</p>}
            {note && <p className="fine">{note}</p>}
            <button className="btn light">{create ? "Create account" : "Sign in"}</button>
            <button type="button" className="link" onClick={() => setCreate(!create)}>{create ? "I already have an account" : "I'm new here"}</button>
            {!create && <button type="button" className="link" onClick={(e) => reset(e.currentTarget.form)}>Forgot your password?</button>}
          </form>
        )}
        {demo && <p className="fine">Demo mode: everything stays on this device.</p>}
      </div>
    </main>
  );
}
