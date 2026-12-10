import Moon from "../components/Moon";
import { signOut, type Entry } from "../lib/db";

export default function Entries({ entries, onEditBirth }: { entries: Entry[]; onEditBirth: () => void }) {
  const days = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = new Date(e.created_at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  return (
    <main className="paper entries">
      <h1>Entries</h1>
      {entries.length === 0 ? (
        <div className="empty">
          <img src="/art/empty-entries.webp" alt="An empty birdcage, door open" />
          <p>Nothing yet. I'm listening.</p>
          <a className="btn red" href="#today">Make the first entry</a>
        </div>
      ) : (
        [...days].map(([day, list]) => (
          <section key={day} className="day">
            <h2>{day}</h2>
            {list.map((e) => (
              <article key={e.id} className={"entry " + e.kind}>
                <div className="meta">
                  <Moon phase={e.sky.moonPhase} size={22} label={e.sky.phase} />
                  <span>{new Date(e.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}{e.kind === "dream" ? " · dream" : ""} · {e.sky.phase} in {e.sky.moonSign}{e.weather ? ` · ${e.weather.tempC}° ${e.weather.label}` : ""}{e.place?.name ? ` · ${e.place.name}` : ""}</span>
                </div>
                <p className="text">{e.text}</p>
                {e.reply && <p className="reply">{e.reply}</p>}
              </article>
            ))}
          </section>
        ))
      )}
      <footer className="foot">
        <button className="link" onClick={onEditBirth}>Edit birth data</button>
        <button className="link" onClick={async () => { await signOut(); location.hash = ""; location.reload(); }}>Sign out</button>
      </footer>
    </main>
  );
}
