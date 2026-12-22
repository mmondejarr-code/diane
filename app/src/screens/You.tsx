import { useEffect, useState } from "react";
import { isAdmin } from "../lib/library";
import { faceIdAvailable, lockOff, lockSettings, setLock } from "../lib/lock";
import { deleteEverything, exportAll, signOut, type Profile } from "../lib/db";
import { SIGNS } from "../lib/sky";
import { locale, setUi, sign as signName, t, ui } from "../lib/i18n";
import { setTheme, theme, type Theme } from "../lib/theme";

export default function You({ profile, onEditBirth }: { profile: Profile; onEditBirth: () => void }) {
  const [look, setLook] = useState<Theme>(theme());
  const [err, setErr] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => { isAdmin().then(setAdmin); faceIdAvailable().then(setFace); }, []);
  const [face, setFace] = useState(false);
  const [lock, setLockState] = useState(lockSettings());
  const [settingUp, setSettingUp] = useState(false);
  const [lockErr, setLockErr] = useState<string | null>(null);

  async function turnOn(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget), pin = String(f.get("pin")), again = String(f.get("again"));
    if (!/^\d{4,6}$/.test(pin)) return setLockErr(t("Use 4 to 6 digits.", "Usa de 4 a 6 dígitos."));
    if (pin !== again) return setLockErr(t("Those don't match.", "No coinciden."));
    const e = await setLock(pin, f.get("face") === "on", profile.name);
    setLockErr(e); setLockState(lockSettings()); setSettingUp(false);
  }
  const sign = (n: string) => profile.chart.planets.find((p) => p.name === n)?.sign;
  const born = new Date(profile.birth_date + "T12:00").toLocaleDateString(locale, { month: "long", day: "numeric", year: "numeric" });
  const rising = profile.chart.asc != null ? SIGNS[Math.floor(profile.chart.asc / 30)] : null;

  async function download() {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `diane-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  }

  async function wipe() {
    if (!confirm(t("Delete your account and every entry? This can't be undone.", "¿Borrar tu cuenta y todas tus entradas? No se puede deshacer."))) return;
    const word = t("delete", "borrar");
    if (prompt(t(`Type "${word}" to confirm.`, `Escribe "${word}" para confirmar.`)) !== word) return;
    const e = await deleteEverything();
    if (e) setErr(e); else { location.hash = ""; location.reload(); }
  }

  return (
    <main className="page you">
      <a className="link back" href="#entries">‹ {t("Entries", "Entradas")}</a>
      <h1>{profile.name}</h1>
      <p className="sub">{t(`Sun in ${sign("Sun")}, Moon in ${sign("Moon")}${rising ? `, rising ${rising}` : ""}. Born ${born}${profile.birth_time ? ` at ${profile.birth_time}` : ""} in ${profile.birth_place.name}.`, `Sol en ${signName(sign("Sun") ?? "")}, Luna en ${signName(sign("Moon") ?? "")}${rising ? `, ascendente ${signName(rising)}` : ""}. Naciste el ${born}${profile.birth_time ? ` a las ${profile.birth_time}` : ""} en ${profile.birth_place.name}.`)}</p>
      <ul className="settings">
        <li>
          {lock ? <>
            <button className="link" onClick={() => { if (confirm(t("Turn off the lock?", "¿Quitar el candado?"))) { lockOff(); setLockState(null); } }}>{t("Turn off the lock", "Quitar el candado")}</button>
            <span className="fine">{t(`Locked with ${lock.credentialId ? "Face ID and a PIN" : "a PIN"} after ${lock.minutes} minutes away.`, `Se cierra con ${lock.credentialId ? "Face ID y un PIN" : "un PIN"} tras ${lock.minutes} minutos fuera.`)}</span>
          </> : settingUp ? (
            <form className="email-form" onSubmit={turnOn}>
              <input name="pin" type="password" inputMode="numeric" autoComplete="new-password" placeholder={t("PIN, 4 to 6 digits", "PIN, de 4 a 6 dígitos")} required />
              <input name="again" type="password" inputMode="numeric" autoComplete="new-password" placeholder={t("The same PIN again", "El mismo PIN otra vez")} required />
              {face && <label className="check"><input name="face" type="checkbox" defaultChecked /> {t("Unlock with Face ID", "Desbloquear con Face ID")}</label>}
              <div className="row"><button className="btn">{t("Lock Diane", "Ponerle candado")}</button><button type="button" className="link" onClick={() => setSettingUp(false)}>{t("Cancel", "Cancelar")}</button></div>
            </form>
          ) : <>
            <button className="link" onClick={() => setSettingUp(true)}>{t("Lock Diane", "Ponerle candado")}</button>
            <span className="fine">{t(`${face ? "Face ID" : "A PIN"} when she opens, and after a few minutes away.`, `${face ? "Face ID" : "Un PIN"} al abrirla, y después de unos minutos fuera.`)}</span>
          </>}
          {lockErr && <p className="err">{lockErr}</p>}
        </li>
        <li><button className="link" onClick={onEditBirth}>{t("Edit birth data", "Editar datos de nacimiento")}</button></li>
        {admin && <li><a className="link" href="#library">{t("Library", "Biblioteca")}</a><span className="fine">{t("Diane's books. Only admins see this.", "Los libros de Diane. Solo los admins ven esto.")}</span></li>}
        <li><button className="link" onClick={download}>{t("Export my data", "Exportar mis datos")}</button><span className="fine">{t("Every entry, reply and chart, as one file.", "Cada entrada, respuesta y carta, en un solo archivo.")}</span></li>
        <li><button className="link" onClick={async () => { await signOut(); location.hash = ""; location.reload(); }}>{t("Sign out", "Cerrar sesión")}</button></li>
        <li>
          <button className="lang" style={{ justifySelf: "start", margin: "6px 0" }} onClick={() => setUi(ui === "en" ? "es" : "en")} aria-label={t("Language: English. Switch to Spanish", "Idioma: español. Cambiar a inglés")}>
            <span className={ui === "en" ? "on" : ""}>English</span><span className={ui === "es" ? "on" : ""}>Español</span>
          </button>
          <span className="fine">Language / Idioma</span>
        </li>
        <li>
          <div className="lang" role="group" style={{ justifySelf: "start", margin: "6px 0" }} aria-label={t("Screen", "Pantalla")}>
            {([["auto", t("Auto", "Auto")], ["light", t("Light", "Claro")], ["dark", t("Dark", "Oscuro")]] as [Theme, string][]).map(([k, label]) => (
              <span key={k} role="button" tabIndex={0} className={look === k ? "on" : ""} onClick={() => { setTheme(k); setLook(k); }}>{label}</span>
            ))}
          </div>
          <span className="fine">{t("Auto goes dark from 8 pm to 7 am.", "Auto se oscurece de 8 pm a 7 am.")}</span>
        </li>
        <li><button className="link danger" onClick={wipe}>{t("Delete my account and everything in it", "Borrar mi cuenta y todo lo que tiene")}</button></li>
      </ul>
      {err && <p className="err">{err}</p>}
    </main>
  );
}
