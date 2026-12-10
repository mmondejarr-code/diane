import { useState } from "react";
import { setNewPassword } from "../lib/db";

// Shown when someone arrives from a password-reset email.
export default function NewPassword({ onDone }: { onDone: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const e = await setNewPassword(String(new FormData(ev.currentTarget).get("password")));
    if (e) setErr(e); else onDone();
  }
  return (
    <main className="page welcome-lite">
      <h1>A new password</h1>
      <form onSubmit={submit} className="email-form">
        <input name="password" type="password" placeholder="New password" required minLength={8} autoComplete="new-password" />
        {err && <p className="err">{err}</p>}
        <button className="btn">Save it</button>
      </form>
    </main>
  );
}
