import { useState } from "react";
import Moon from "../components/Moon";
import Thread from "../components/Thread";
import { deleteEntry, updateEntry, type Entry, type Profile } from "../lib/db";
import { redate } from "../lib/compose";
import { transitsTo } from "../lib/sky";
import { PHASE_INVITES, ASPECT_MEANS } from "../lib/tradition";

const MOOD = ["very low", "low", "mixed", "good", "very good"];
const ENERGY = ["drained", "tired", "ordinary", "lively", "wired"];
const local = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// One entry, with its sky in detail: the fact, what tradition says (labeled), and what this person's record shows.
export default function EntryView({ entry, entries, profile, onChange, onDelete }: {
  entry: Entry; entries: Entry[]; profile: Profile | null; onChange: (e: Entry) => void; onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(entry.text);
  const [when, setWhen] = useState(local(entry.created_at));
  const [busy, setBusy] = useState(false);
  const s = entry.sky, g = entry.signals;
  const at = new Date(entry.created_at);
  const transits = profile ? transitsTo(profile.chart, at) : s.transits ?? [];

  // The record for this phase, counted in code.
  const same = entries.filter((e) => e.sky.phase === s.phase);
  const withMood = (xs: Entry[]) => xs.filter((e) => e.signals).map((e) => e.signals!.mood);
  const inPhase = withMood(same), rest = withMood(entries.filter((e) => e.sky.phase !== s.phase));
  let record = `${same.length} of your ${entries.length} entries were written under a ${s.phase.toLowerCase()}.`;
  if (inPhase.length >= 3 && rest.length >= 3) {
    const d = avg(inPhase) - avg(rest);
    record += Math.abs(d) < 0.3 ? " Your mood in them is about the same as the rest." : ` Your mood in them runs ${d > 0 ? "higher" : "lower"} than the rest (${avg(inPhase).toFixed(1)} against ${avg(rest).toFixed(1)}, on a scale from -2 to 2).`;
  } else record += " Too few to compare yet.";

  async function save() {
    setBusy(true);
    let next = entry;
    if (text.trim() && text !== entry.text) { await updateEntry(entry.id, { text: text.trim() }); next = { ...next, text: text.trim() }; }
    if (when !== local(entry.created_at)) next = await redate(next, new Date(when), profile);
    onChange(next); setEditing(false); setBusy(false);
  }

  async function remove() {
    if (!confirm("Delete this entry? This can't be undone.")) return;
    await deleteEntry(entry.id); onDelete(entry.id);
  }

  return (
    <main className="page entry-view">
      <a className="link back" href="#entries">‹ Entries</a>
      <p className="when">{at.toLocaleString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}{entry.kind === "dream" ? " · Dream" : ""}</p>

      {editing ? (
        <div className="edit">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} />
          <label>Date and time<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
          <p className="fine">Changing the date moves the entry's sky with it.</p>
          <div className="row"><button className="btn" onClick={save} disabled={busy}>Save</button><button className="link" onClick={() => { setEditing(false); setText(entry.text); setWhen(local(entry.created_at)); }}>Cancel</button></div>
        </div>
      ) : (
        <p className="text big">{entry.text}</p>
      )}
      <Thread entry={entry} profile={profile} onChange={onChange} />

      {g && (
        <section className="block">
          <h3>What Diane noted</h3>
          <p className="chips">
            <span>Mood: {MOOD[g.mood + 2]}</span><span>Energy: {ENERGY[g.energy + 2]}</span>
            {[...g.themes, ...g.people, ...g.places, ...g.body, ...g.symbols].map((x, i) => <span key={x + i}>{x}</span>)}
          </p>
        </section>
      )}

      <section className="block">
        <h3>The sky</h3>
        <div className="skyrow"><Moon phase={s.moonPhase} size={56} label={s.phase} />
          <p><b>{s.phase} in {s.moonSign}</b>, {Math.round(s.illumination * 100)}% lit. Sun in {s.sunSign}.
            {s.retrograde.length ? ` ${s.retrograde.join(" and ")} retrograde.` : " No planets retrograde."}
            {s.eclipse ? ` ${s.eclipse}.` : ""}</p>
        </div>
        {transits.length > 0 && (
          <ul className="transits">
            {transits.slice(0, 6).map((t) => <li key={t.planet + t.aspect + t.natal}>{t.planet} {t.aspect} your {t.natal}<span className="fine">{ASPECT_MEANS[t.aspect]} · {t.orb}° from exact</span></li>)}
          </ul>
        )}
        <p className="tradition"><span className="tag">Tradition says</span> {PHASE_INVITES[s.phase]}</p>
        <p className="record"><span className="tag">Your record</span> {record}</p>
      </section>

      {(entry.place?.name || entry.weather) && (
        <section className="block"><h3>Where</h3>
          <p>{[entry.place?.name, entry.weather && `${entry.weather.tempC}°, ${entry.weather.label}`].filter(Boolean).join(" · ")}</p>
        </section>
      )}

      {!editing && <div className="row foot"><button className="link" onClick={() => setEditing(true)}>Edit</button><button className="link danger" onClick={remove}>Delete</button></div>}
    </main>
  );
}
