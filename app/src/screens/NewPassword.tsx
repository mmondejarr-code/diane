import { useState } from "react";
import { setNewPassword } from "../lib/db";
import { t } from "../lib/i18n";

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
      <h1>{t("A new password", "Una contraseña nueva")}</h1>
      <form onSubmit={submit} className="email-form">
        <input name="password" type="password" placeholder={t("New password", "Contraseña nueva")} required minLength={8} autoComplete="new-password" />
        {err && <p className="err">{err}</p>}
        <button className="btn">{t("Save it", "Guardarla")}</button>
      </form>
    </main>
  );
}
