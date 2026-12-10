import { useState } from "react";
import { demo, signInWithEmail, signInWithGoogle } from "../lib/db";

export default function Welcome({ onIn }: { onIn: () => void }) {
  const [email, setEmail] = useState(false);
  const [create, setCreate] = useState(true);
  const [err, setErr] = useState<string | null>(null);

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
            <button className="btn light" onClick={signInWithGoogle}>Continue with Google</button>
            <button className="btn ghost" onClick={() => setEmail(true)}>Use email and password</button>
          </>
        ) : (
          <form onSubmit={submit} className="email-form">
            <input name="email" type="email" placeholder="Email" required autoComplete="email" />
            <input name="password" type="password" placeholder="Password" required minLength={8} autoComplete={create ? "new-password" : "current-password"} />
            {err && <p className="err">{err}</p>}
            <button className="btn light">{create ? "Create account" : "Sign in"}</button>
            <button type="button" className="link" onClick={() => setCreate(!create)}>{create ? "I already have an account" : "I'm new here"}</button>
          </form>
        )}
        {demo && <p className="fine">Demo mode: everything stays on this device.</p>}
      </div>
    </main>
  );
}
