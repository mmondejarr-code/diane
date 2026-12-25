import { useState } from "react";
import Moon from "../components/Moon";
import { markLucid, practice, wasLucid } from "../lib/lucid";
import Photos from "../components/Photos";
import { deletePhotosOf } from "../lib/pictures";
import Thread from "../components/Thread";
import { shownText } from "../lib/unglue";
import { deleteEntry, updateEntry, type Entry, type Profile } from "../lib/db";
import { forgetFrom, readSignals, redate, type Patch } from "../lib/compose";
import { transitsTo } from "../lib/sky";
import { PHASE_INVITES, ASPECT_MEANS } from "../lib/tradition";
import { aspect, locale, phase, planet, sign, t, ui, weather } from "../lib/i18n";
import { eclipseText } from "./Today";

const PHASE_INVITES_ES: Record<string, string> = {
  "New moon": "Empezar a oscuras: poner una intención y guardártela.",
  "Waxing crescent": "Dar el primer paso pequeño en lo que empezaste.",
  "First quarter": "Decisiones y fricción: pasar la primera resistencia.",
  "Waxing gibbous": "Pulir y ajustar antes de que todo llegue a su punto.",
  "Full moon": "Culminación y visibilidad: las cosas salen a la luz y las emociones se suben.",
  "Waning gibbous": "Compartir lo aprendido, agradecer, digerir.",
  "Last quarter": "Soltar y sacar lo que no funcionó.",
  "Waning crescent": "Descansar y rendirse antes del siguiente ciclo.",
};
const ASPECT_MEANS_ES: Record<string, string> = { conjunct: "se funde con", sextile: "le abre una puerta a", square: "presiona a", trine: "fluye fácil con", opposite: "jala en contra de" };

const local = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// One entry, with its sky in detail: the fact, what tradition says (labeled), and what this person's record shows.
export default function EntryView({ entry, entries, profile, back, onPatch, onDelete }: {
  entry: Entry; entries: Entry[]; profile: Profile | null; back: { href: string; label: string }; onPatch: Patch; onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(shownText(entry));
  const [when, setWhen] = useState(local(entry.created_at));
  const [busy, setBusy] = useState(false);
  const [lucid, setLucid] = useState(() => wasLucid(entry.id));
  const [err, setErr] = useState<string | null>(null);
  const edit = () => { setText(shownText(entry)); setWhen(local(entry.created_at)); setErr(null); setEditing(true); };
  const s = entry.sky;
  const at = new Date(entry.created_at);
  const transits = profile ? transitsTo(profile.chart, at) : s.transits ?? [];

  // The record for this phase, counted in code.
  const same = entries.filter((e) => e.sky.phase === s.phase);
  const withMood = (xs: Entry[]) => xs.filter((e) => e.signals).map((e) => e.signals!.mood);
  const inPhase = withMood(same), rest = withMood(entries.filter((e) => e.sky.phase !== s.phase));
  let record = entries.length === 1 ? t(`This is your first entry, under a ${s.phase.toLowerCase()}.`, `Esta es tu primera entrada, bajo ${phase(s.phase).toLowerCase()}.`) : t(`${same.length} of your ${entries.length} entries ${same.length === 1 ? "was" : "were"} written under a ${s.phase.toLowerCase()}.`, `${same.length} de tus ${entries.length} entradas ${same.length === 1 ? "se escribió" : "se escribieron"} bajo ${phase(s.phase).toLowerCase()}.`);
  if (inPhase.length >= 3 && rest.length >= 3) {
    const d = avg(inPhase) - avg(rest);
    record += Math.abs(d) < 0.3 ? t(" Your mood in them is about the same as the rest.", " Tu ánimo en ellas es más o menos igual que en las demás.") : t(` Your mood in them runs ${d > 0 ? "higher" : "lower"} than the rest (${avg(inPhase).toFixed(1)} against ${avg(rest).toFixed(1)}, on a scale from -2 to 2).`, ` Tu ánimo en ellas va más ${d > 0 ? "alto" : "bajo"} que en las demás (${avg(inPhase).toFixed(1)} contra ${avg(rest).toFixed(1)}, en una escala de -2 a 2).`);
  } else record += t(" Too few to compare yet.", " Todavía son muy pocas para comparar.");

  async function save() {
    const words = text.trim(), date = new Date(when);
    if (!words) return setErr(t("An entry needs at least a word. To remove it, delete it.", "Una entrada necesita al menos una palabra. Si quieres quitarla, bórrala."));
    if (Number.isNaN(+date)) return setErr(t("That date isn't complete.", "A esa fecha le falta algo."));
    setBusy(true); setErr(null);
    try {
      // New words mean new signals: the old ones are cleared, and Diane reads the entry again without adding a message.
      if (words !== shownText(entry)) { const p = { text: words, signals: null }; await updateEntry(entry.id, p); forgetFrom(entry.id, entry.created_at); onPatch(entry.id, p); readSignals({ ...entry, ...p }, profile, onPatch); }
      if (when !== local(entry.created_at)) { onPatch(entry.id, await redate(entry, date, profile)); forgetFrom(entry.id, entry.created_at, date.toISOString()); }
      setEditing(false);
    } catch { setErr(t("It didn't save. Try again.", "No se guardó, inténtalo otra vez.")); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!confirm(t("Delete this entry? This can't be undone.", "¿Borrar esta entrada? No se puede deshacer."))) return;
    try { await deletePhotosOf(entry.id); await deleteEntry(entry.id); forgetFrom(entry.id, entry.created_at); onDelete(entry.id); } catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }

  return (
    <main className="page entry-view">
      <a className="link back" href={back.href}>‹ {back.label}</a>
      <p className="when">{at.toLocaleString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}{entry.kind === "dream" ? t(" · Dream", " · Sueño") : ""}</p>

      {editing ? (
        <div className="edit">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} />
          <label>{t("Date and time", "Fecha y hora")}<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
          <p className="fine">{t("Changing the date moves the entry's sky with it.", "Si cambias la fecha, el cielo de la entrada se mueve con ella.")}</p>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="row"><button className="btn" onClick={save} disabled={busy}>{busy ? t("Saving…", "Guardando…") : t("Save", "Guardar")}</button><button className="link" onClick={() => setEditing(false)}>{t("Cancel", "Cancelar")}</button></div>
        </div>
      ) : (
        <p className="text big">{shownText(entry)}</p>
      )}
      {entry.kind === "dream" && practice() && <button className={"knew" + (lucid ? " on" : "")} aria-pressed={lucid} onClick={() => { markLucid(entry.id, !lucid); setLucid(!lucid); }}>{lucid ? "✦ " : "✧ "}{t("I knew I was dreaming", "Me di cuenta de que soñaba")}</button>}
      <Photos entry={entry.id} />
      <Thread entry={entry} profile={profile} onPatch={onPatch} />

      <section className="block night">
        <h3>{t("The sky", "El cielo")}</h3>
        <div className="skyrow"><Moon phase={s.moonPhase} size={56} label={phase(s.phase)} />
          <p><b>{phase(s.phase)} {t("in", "en")} {sign(s.moonSign)}</b>, {Math.round(s.illumination * 100)}{t("% lit. Sun in", "% iluminada. Sol en")} {sign(s.sunSign)}.
            {s.retrograde.length ? " " + t(`${s.retrograde.join(" and ")} retrograde.`, `${s.retrograde.map(planet).join(" y ")} retrógrado${s.retrograde.length > 1 ? "s" : ""}.`) : t(" No planets retrograde.", " Ningún planeta retrógrado.")}
            {s.eclipse ? ` ${eclipseText(s.eclipse)}.` : ""}</p>
        </div>
        {transits.length > 0 && (
          <ul className="transits">
            {transits.slice(0, 6).map((x) => <li key={x.planet + x.aspect + x.natal}>{t(`${x.planet} ${x.aspect} your ${x.natal}`, `${planet(x.planet)} ${aspect(x.aspect)} tu ${planet(x.natal)}`)}<span className="fine">{t(ASPECT_MEANS[x.aspect], ASPECT_MEANS_ES[x.aspect])} · {t(`${x.orb}° from exact`, `a ${x.orb}° de exacto`)}</span></li>)}
          </ul>
        )}
        <p className="tradition"><span className="tag">{t("Tradition says", "La tradición dice")}</span> {t(PHASE_INVITES[s.phase], PHASE_INVITES_ES[s.phase])}</p>
        <p className="record"><span className="tag">{t("Your record", "Tu registro")}</span> {record}</p>
      </section>

      {(entry.place?.name || entry.weather) && (
        <section className="block"><h3>{t("Where", "Dónde")}</h3>
          <p>{[entry.place?.name, entry.weather && `${entry.weather.tempC}°, ${weather(entry.weather.label)}`].filter(Boolean).join(" · ")}</p>
        </section>
      )}

      {!editing && <div className="row foot"><button className="link" onClick={edit}>{t("Edit", "Editar")}</button><button className="link danger" onClick={remove}>{t("Delete", "Borrar")}</button></div>}
    </main>
  );
}
