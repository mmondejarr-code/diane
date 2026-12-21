import { useEffect, useState } from "react";
import ChartWheel from "../components/ChartWheel";
import { saveProfile, type Place, type Profile } from "../lib/db";
import { searchPlace } from "../lib/geo";
import { natalChart, zonedToUtc, SIGNS, type Chart } from "../lib/sky";

export default function Onboarding({ initial, onDone }: { initial?: Profile | null; onDone: (p: Profile) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [date, setDate] = useState(initial?.birth_date ?? "");
  const [time, setTime] = useState(initial?.birth_time ?? "");
  const [noTime, setNoTime] = useState(initial ? !initial.birth_time : false);
  const [q, setQ] = useState(initial?.birth_place.name ?? "");
  const [place, setPlace] = useState<Place | null>(initial?.birth_place ?? null);
  const [hits, setHits] = useState<Place[]>([]);
  const [chart, setChart] = useState<Chart | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (place && q === place.name) return;
    if (q.trim().length < 2) return setHits([]);
    const t = setTimeout(() => searchPlace(q.split(",")[0]).then(setHits).catch(() => setHits([])), 300);
    return () => clearTimeout(t);
  }, [q, place]);

  const ready = name.trim() && date && (noTime || time) && place?.tz;
  // Say what's still missing instead of a silent grey button.
  const missing = !name.trim() ? "Add your name." : !date ? "Add your date of birth." : !(noTime || time) ? "Finish the time, AM or PM included, or tick \"I don't know the time\"." : !place?.tz ? (q.trim() ? "Pick your city from the list under it." : "Add your place of birth.") : null;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!ready) return;
    setSaving(true);
    const utc = zonedToUtc(date, noTime ? "12:00" : time, place!.tz!);
    const c = natalChart(utc, place!.lat, place!.lon, !noTime);
    const p: Profile = { name: name.trim(), birth_date: date, birth_time: noTime ? null : time, birth_place: place!, chart: c };
    await saveProfile(p);
    setChart(c);
    setSaving(false);
  }

  const sun = chart?.planets.find((p) => p.name === "Sun")?.sign;
  const moon = chart?.planets.find((p) => p.name === "Moon")?.sign;
  const rising = chart?.asc != null ? SIGNS[Math.floor(chart.asc / 30)] : null;

  return (
    <main className="page onboarding">
      <ChartWheel chart={chart} />
      {!chart ? (
        <form onSubmit={submit} className="birth">
          <h2>Before we start, where did your sky begin?</h2>
          <label>Your name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" required /></label>
          <label>Date of birth<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label>Time of birth
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={noTime} required={!noTime} />
          </label>
          <label className="check"><input type="checkbox" checked={noTime} onChange={(e) => setNoTime(e.target.checked)} /> I don't know the time</label>
          {noTime && <p className="fine">Without a time there's no rising sign and the Moon may be a sign off. You can add it later.</p>}
          <label>Place of birth
            <input value={q} onChange={(e) => { setQ(e.target.value); setPlace(null); }} placeholder="City" autoComplete="off" required />
          </label>
          {!place && hits.length > 0 && (
            <ul className="hits">{hits.map((h) => <li key={h.name + h.lat}><button type="button" onClick={() => { setPlace(h); setQ(h.name); setHits([]); }}>{h.name}</button></li>)}</ul>
          )}
          {missing && <p className="fine">{missing}</p>}
          <button className="btn" disabled={!ready || saving}>{saving ? "Drawing your sky…" : "Draw my chart"}</button>
          <p className="fine">Your birth data is private to you and used only to read your chart.</p>
        </form>
      ) : (
        <div className="there">
          <h2>There you are, {name.trim().split(/\s+/)[0]}.</h2>
          <p>Sun in {sun}, Moon in {moon}{rising ? `, rising ${rising}` : ""}. That's the sky you started under. From here on, I'll set your days against it.</p>
          <button className="btn" onClick={() => onDone({ name: name.trim(), birth_date: date, birth_time: noTime ? null : time, birth_place: place!, chart })}>Begin</button>
        </div>
      )}
    </main>
  );
}
