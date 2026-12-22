import { useEffect, useState } from "react";
import ChartWheel from "../components/ChartWheel";
import { isAdmin } from "../lib/library";
import { faceIdAvailable, lockOff, lockSettings, setLock } from "../lib/lock";
import { deleteEverything, exportAll, signOut, unsaved, type Profile } from "../lib/db";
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
  const [chart, setChart] = useState(false);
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

  const seg = <T extends string>(now: T, opts: [T, string][], pick: (k: T) => void, label: string) => (
    <div className="seg" role="group" aria-label={label}>
      {opts.map(([k, l]) => <button key={k} className={now === k ? "on" : ""} aria-pressed={now === k} onClick={() => pick(k)}>{l}</button>)}
    </div>
  );
  return (
    <main className="page you">
      <p className="lab">{t("Settings", "Ajustes")}</p>
      <h1>{profile.name}</h1>
      <p className="sub">{t(`Born ${born}${profile.birth_time ? ` at ${profile.birth_time}` : ""} in ${profile.birth_place.name}.`, `Naciste el ${born}${profile.birth_time ? ` a las ${profile.birth_time}` : ""} en ${profile.birth_place.name}.`)}</p>
      <div className="group">
        <div className="big">
          <div><span className="lab">{t("Sun", "Sol")}</span><b>{signName(sign("Sun") ?? "")}</b></div>
          <div><span className="lab">{t("Moon", "Luna")}</span><b>{signName(sign("Moon") ?? "")}</b></div>
          <div><span className="lab">{t("Rising", "Ascendente")}</span><b>{rising ? signName(rising) : "—"}</b></div>
        </div>
        <button className="set link-row" onClick={() => setChart(!chart)}>{chart ? t("Hide your chart", "Ocultar tu carta") : t("See your chart", "Ver tu carta")}<span aria-hidden>›</span></button>
        {chart && <div className="chart-in"><ChartWheel chart={profile.chart} /></div>}
      </div>

      <div className="group">
        <div className="set"><span>{t("Language", "Idioma")}</span>{seg(ui, [["en", "English"], ["es", "Español"]], (k) => k !== ui && setUi(k), "Language / Idioma")}</div>
        <div className="set"><span>{t("Theme", "Tema")}</span>{seg(look, [["auto", t("Auto", "Auto")], ["light", t("Light", "Claro")], ["dark", t("Dark", "Oscuro")]], (k) => { setTheme(k); setLook(k); }, t("Theme", "Tema"))}</div>
        <div className="set col">
          <div className="set-line"><span>{face ? "Face ID" : t("Lock", "Candado")}</span>
            {lock ? <button className="inline" onClick={() => { if (confirm(t("Turn off the lock?", "¿Quitar el candado?"))) { lockOff(); setLockState(null); } }}>{t("On · turn off", "Activo · quitar")}</button>
              : !settingUp && <button className="inline" onClick={() => setSettingUp(true)}>{t("Off · turn on", "Apagado · activar")}</button>}
          </div>
          {lock && <span className="fine">{t(`Locks with ${lock.credentialId ? "Face ID and a PIN" : "a PIN"} after ${lock.minutes} minutes away.`, `Se cierra con ${lock.credentialId ? "Face ID y un PIN" : "un PIN"} tras ${lock.minutes} minutos fuera.`)}</span>}
          {settingUp && (
            <form className="email-form" onSubmit={turnOn}>
              <input className="field" name="pin" type="password" inputMode="numeric" autoComplete="new-password" placeholder={t("PIN, 4 to 6 digits", "PIN, de 4 a 6 dígitos")} required />
              <input className="field" name="again" type="password" inputMode="numeric" autoComplete="new-password" placeholder={t("The same PIN again", "El mismo PIN otra vez")} required />
              {face && <label className="check"><input name="face" type="checkbox" defaultChecked /> {t("Unlock with Face ID", "Desbloquear con Face ID")}</label>}
              <div className="row"><button className="btn">{t("Lock Diane", "Ponerle candado")}</button><button type="button" className="link" onClick={() => setSettingUp(false)}>{t("Cancel", "Cancelar")}</button></div>
            </form>
          )}
          {lockErr && <p className="err">{lockErr}</p>}
        </div>
      </div>

      <div className="group">
        <button className="set link-row" onClick={onEditBirth}>{t("Birth details", "Datos de nacimiento")}<span aria-hidden>›</span></button>
        <button className="set link-row" onClick={download}>{t("Export my entries", "Exportar mis entradas")}<span aria-hidden>›</span></button>
        {admin && <a className="set link-row" href="#library">{t("Library", "Biblioteca")}<span aria-hidden>›</span></a>}
        <button className="set link-row" onClick={async () => { if (unsaved() && !confirm(t("There's something you wrote and didn't save. Signing out deletes it. Sign out anyway?", "Hay algo que escribiste y no guardaste. Si cierras sesión, se borra. ¿Cerrar de todos modos?"))) return; await signOut(); location.hash = ""; location.reload(); }}>{t("Sign out", "Cerrar sesión")}<span aria-hidden>›</span></button>
      </div>
      <button className="link danger delete" onClick={wipe}>{t("Delete my account and everything in it", "Borrar mi cuenta y todo lo que tiene")}</button>
      {err && <p className="err">{err}</p>}
      <p className="fine center">{t("I'm a witch, not a fanatic. Your entries are yours.", "Soy bruja, no fanática. Tus entradas son tuyas.")}</p>
    </main>
  );
}
