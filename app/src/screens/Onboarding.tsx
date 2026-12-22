import { useEffect, useState } from "react";
import ChartWheel from "../components/ChartWheel";
import { saveProfile, type Place, type Profile } from "../lib/db";
import { searchPlace } from "../lib/geo";
import { natalChart, zonedToUtc, SIGNS, type Chart } from "../lib/sky";
import { sign, t } from "../lib/i18n";

export default function Onboarding({ initial, onDone, onCancel }: { initial?: Profile | null; onDone: (p: Profile) => void; onCancel?: () => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [date, setDate] = useState(initial?.birth_date ?? "");
  const [time, setTime] = useState(initial?.birth_time ?? "");
  const [noTime, setNoTime] = useState(initial ? !initial.birth_time : false);
  const [q, setQ] = useState(initial?.birth_place.name ?? "");
  const [place, setPlace] = useState<Place | null>(initial?.birth_place ?? null);
  const [hits, setHits] = useState<Place[]>([]);
  const [none, setNone] = useState<"none" | "down" | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setNone(null);
    if (place && q === place.name) return;
    if (q.trim().length < 2) return setHits([]);
    let live = true; // an older search that answers late is ignored
    const k = setTimeout(() => searchPlace(q).then((xs) => { if (live) { setHits(xs); if (!xs.length) setNone("none"); } }).catch(() => { if (live) { setHits([]); setNone("down"); } }), 300);
    return () => { live = false; clearTimeout(k); };
  }, [q, place]);

  const ready = name.trim() && date && (noTime || time) && place?.tz;
  // Say what's still missing instead of a silent grey button.
  const missing = !name.trim() ? t("Add your name.", "Escribe tu nombre.") : !date ? t("Add your date of birth.", "Escribe tu fecha de nacimiento.") : !(noTime || time) ? t("Finish the time, AM or PM included, or tick \"I don't know the time\".", "Completa la hora, con a.m. o p.m., o marca \"No sé la hora\".") : !place?.tz ? (q.trim() ? t("Pick your city from the list under it.", "Elige tu ciudad de la lista de abajo.") : t("Add your place of birth.", "Escribe dónde naciste.")) : null;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!ready) return;
    setSaving(true); setErr(false);
    const utc = zonedToUtc(date, noTime ? "12:00" : time, place!.tz!);
    const c = natalChart(utc, place!.lat, place!.lon, !noTime);
    const p: Profile = { name: name.trim(), birth_date: date, birth_time: noTime ? null : time, birth_place: place!, chart: c };
    try { await saveProfile(p); setChart(c); }
    catch { setErr(true); }
    finally { setSaving(false); }
  }

  const sun = chart?.planets.find((p) => p.name === "Sun")?.sign;
  const moon = chart?.planets.find((p) => p.name === "Moon")?.sign;
  const rising = chart?.asc != null ? SIGNS[Math.floor(chart.asc / 30)] : null;

  return (
    <main className="page onboarding">
      {onCancel && !chart && <button type="button" className="link back" onClick={onCancel}>‹ {t("Settings", "Ajustes")}</button>}
      <ChartWheel chart={chart} />
      {!chart ? (
        <form onSubmit={submit} className="birth">
          <h2>{t("Before we start, where did your sky begin?", "Antes de empezar, ¿dónde comenzó tu cielo?")}</h2>
          <label>{t("Your name", "Tu nombre")}<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required /></label>
          <label>{t("Date of birth", "Fecha de nacimiento")}<input type="date" min="1900-01-01" max={new Date().toLocaleDateString("en-CA")} value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>{t("Time of birth", "Hora de nacimiento")}
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={noTime} required={!noTime} />
          </label>
          <label className="check"><input type="checkbox" checked={noTime} onChange={(e) => setNoTime(e.target.checked)} /> {t("I don't know the time", "No sé la hora")}</label>
          {noTime && <p className="fine">{t("Without a time there's no rising sign and the Moon may be a sign off. You can add it later.", "Sin la hora no hay ascendente, y la Luna podría quedar un signo desfasada. Puedes agregarla después.")}</p>}
          <label>{t("Place of birth", "Lugar de nacimiento")}
            <input value={q} onChange={(e) => { setQ(e.target.value); setPlace(null); }} placeholder={t("City", "Ciudad")} autoComplete="off" required />
          </label>
          {!place && hits.length > 0 && (
            <ul className="hits">{hits.map((h) => <li key={h.name + h.lat}><button type="button" onClick={() => { setPlace(h); setQ(h.name); setHits([]); }}>{h.name}</button></li>)}</ul>
          )}
          {!place && none && <p className="fine" role="status">{none === "none" ? t("I can't find that city. Try the nearest bigger one.", "No encuentro esa ciudad. Prueba con la más grande que esté cerca.") : t("The city search isn't answering. Try again in a moment.", "La búsqueda de ciudades no contesta. Prueba otra vez en un momento.")}</p>}
          {missing && !none && <p className="fine">{missing}</p>}
          {err && <p className="err" role="alert">{t("It didn't save. Try again.", "No se guardó, inténtalo otra vez.")}</p>}
          <button className="btn" disabled={!ready || saving}>{saving ? t("Drawing your sky…", "Dibujando tu cielo…") : t("Draw my chart", "Dibuja mi carta")}</button>
          {onCancel && <button type="button" className="link cancel" onClick={onCancel}>{t("Cancel", "Cancelar")}</button>}
          <p className="fine">{t("Your birth data is private to you and used only to read your chart.", "Tus datos de nacimiento son solo tuyos y se usan únicamente para leer tu carta.")}</p>
        </form>
      ) : (
        <div className="there">
          <h2>{t("There you are,", "Ahí estás,")} {name.trim().split(/\s+/)[0]}.</h2>
          <p>{t(`Sun in ${sun}, Moon in ${moon}${rising ? `, rising ${rising}` : ""}. That's the sky you started under. From here on, I'll set your days against it.`, `Sol en ${sign(sun ?? "")}, Luna en ${sign(moon ?? "")}${rising ? `, ascendente ${sign(rising)}` : ""}. Ese es el cielo bajo el que empezaste. De aquí en adelante, pondré tus días contra él.`)}</p>
          <button className="btn" onClick={() => onDone({ name: name.trim(), birth_date: date, birth_time: noTime ? null : time, birth_place: place!, chart })}>{t("Begin", "Empezar")}</button>
        </div>
      )}
    </main>
  );
}
