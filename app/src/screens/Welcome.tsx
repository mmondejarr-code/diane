import { useState } from "react";
import Mirror from "../components/Mirror";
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
    <main className={"welcome" + (email ? " open" : "")}>
      <div className="welcome-title">
        <Mirror listening={false} onClick={() => setEmail(true)} />
        <h1>Diane</h1>
        <p>A journal that listens, and reads your days against the sky.</p>
      </div>
      <div className="welcome-actions">
        {!email ? (
          <div className="welcome-step" key="door">
            <button className="btn pill" onClick={() => setEmail(true)}>Come in</button>
            {GOOGLE && <button className="btn pill ghost" onClick={signInWithGoogle}>Continue with Google</button>}
          </div>
        ) : (
          <form onSubmit={submit} className="email-form welcome-step" key={create ? "new" : "back"}>
            <p className="welcome-say">{create ? "First time? Tell me where to find you." : "Welcome back. Remind me who you are."}</p>
            <label className="field"><span>Your email</span>
              <input name="email" type="email" required autoComplete="email" autoFocus />
            </label>
            <label className="field"><span>{create ? "A password, eight letters or more" : "Your password"}</span>
              <input name="password" type="password" required minLength={8} autoComplete={create ? "new-password" : "current-password"} />
            </label>
            {err && <p className="err">{err}</p>}
            {note && <p className="fine">{note}</p>}
            <button className="btn pill">{create ? "Begin" : "Open my journal"}</button>
            <div className="welcome-links">
              <button type="button" className="link" onClick={() => { setErr(null); setCreate(!create); }}>{create ? "I've been here before" : "I'm new here"}</button>
              {!create && <button type="button" className="link" onClick={(e) => reset(e.currentTarget.form)}>Forgot it?</button>}
            </div>
          </form>
        )}
        {demo && <p className="fine">Demo mode: everything stays on this device.</p>}
      </div>
    </main>
  );
}
