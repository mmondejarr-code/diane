import { useEffect, useState } from "react";
import ChartWheel from "../components/ChartWheel";
import { isAdmin } from "../lib/library";
import { faceIdAvailable, lockOff, lockSettings, setLock } from "../lib/lock";
import { deleteEverything, exportAll, signOut, unsaved, type Profile } from "../lib/db";
import { placeChoice, setPlaceChoice } from "../lib/compose";
import { sendKeepsakes } from "../lib/keepsakes";
import { turnOffReminders } from "../lib/lucid";
import { exportShelf, forgetLocalPictures } from "../lib/pictures";
import { SIGNS } from "../lib/sky";
import { locale, setUi, sign as signName, t, ui } from "../lib/i18n";
import { setTheme, theme, type Theme } from "../lib/theme";

export default function You({ profile, onEditBirth }: { profile: Profile; onEditBirth: () => void }) {
  const [look, setLook] = useState<Theme>(theme());
  const [err, setErr] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => { isAdmin().then(setAdmin); faceIdAvailable().then(setFace); }, []);
  const [saving, setSaving] = useState(false);
  const [where, setWhere] = useState(placeChoice() === true);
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
    if (saving) return;
    setErr(null); setSaving(true);
    try {
      const name = `diane-${new Date().toLocaleDateString("en-CA")}.json`; // today, here
      const file = new File([JSON.stringify({ ...(await exportAll()), ...(await exportShelf()) }, null, 2)], name, { type: "application/json" });
      // On a phone, the share sheet: save it to Files or send it wherever you like. If it's refused, a plain download.
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; } catch (e: any) { if (e?.name === "AbortError") return; }
      }
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
    } catch { setErr(t("The export didn't work. Try again.", "No se pudo exportar. Inténtalo otra vez.")); }
    finally { setSaving(false); }
  }

  async function wipe() {
    if (!confirm(t("Delete your account and every entry? This can't be undone.", "¿Borrar tu cuenta y todas tus entradas? No se puede deshacer."))) return;
    const word = t("delete", "borrar");
    const typed = prompt(t(`Type "${word}" to confirm.`, `Escribe "${word}" para confirmar.`));
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== word) return setErr(t(`Nothing was deleted: the word was "${word}".`, `No se borró nada: la palabra era "${word}".`));
    setErr(null);
    const e = await deleteEverything();
    if (e) setErr(e); else { forgetLocalPictures(); location.hash = ""; location.reload(); }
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
          <div className="set-line"><span>{t("Place and weather", "Lugar y clima")}</span>{seg(where ? "on" : "off", [["on", t("On", "Sí")], ["off", t("Off", "No")]], (k) => { setPlaceChoice(k === "on"); setWhere(k === "on"); }, t("Place and weather", "Lugar y clima"))}</div>
          <span className="fine">{t("With each entry, the city and the weather. Your position is rounded to about a kilometer before it leaves the phone.", "En cada entrada, la ciudad y el clima. Tu posición se redondea a un kilómetro, más o menos, antes de salir del teléfono.")}</span>
        </div>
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
        <button className="set link-row" onClick={download}>{saving ? t("Gathering everything…", "Juntando todo…") : t("Export my entries", "Exportar mis entradas")}<span aria-hidden>›</span></button>
        {admin && <a className="set link-row" href="#library">{t("Library", "Biblioteca")}<span aria-hidden>›</span></a>}
        <button className="set link-row" onClick={async () => { if (unsaved() && !confirm(t("There's something you wrote and didn't save. Signing out deletes it. Sign out anyway?", "Hay algo que escribiste y no guardaste. Si cierras sesión, se borra. ¿Cerrar de todos modos?"))) return; await Promise.race([sendKeepsakes(), new Promise((ok) => setTimeout(ok, 4000))]); await Promise.race([turnOffReminders().catch(() => {}), new Promise((ok) => setTimeout(ok, 4000))]); await signOut(); location.hash = ""; location.reload(); }}>{t("Sign out", "Cerrar sesión")}<span aria-hidden>›</span></button>
      </div>
      <button className="link danger delete" onClick={wipe}>{t("Delete my account and everything in it", "Borrar mi cuenta y todo lo que tiene")}</button>
      {err && <p className="err center" role="alert">{err}</p>}
      <p className="fine center">{t("I'm a witch, not a fanatic. Your entries are yours.", "Soy bruja, no fanática. Tus entradas son tuyas.")}</p>
    </main>
  );
}
