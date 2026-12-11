import Moon from "../components/Moon";
import type { Entry } from "../lib/db";

export default function Entries({ entries }: { entries: Entry[] }) {
  const days = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = new Date(e.created_at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    days.set(k, [...(days.get(k) ?? []), e]);
  }
  return (
    <main className="page entries">
      <h1>Entries</h1>
      {entries.length === 0 ? (
        <div className="empty">
          <p>Nothing yet. I'm listening.</p>
          <a className="btn" href="#today">Make the first entry</a>
        </div>
      ) : (
        [...days].map(([day, list]) => (
          <section key={day} className="day">
            <h2>{day}</h2>
            {list.map((e) => (
              <a key={e.id} href={"#entry/" + e.id} className={"entry " + e.kind}>
                <div className="meta">
                  <Moon phase={e.sky.moonPhase} size={22} label={e.sky.phase} />
                  <span>{new Date(e.created_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}{e.kind === "dream" ? " · dream" : ""} · {e.sky.phase} in {e.sky.moonSign}{e.weather ? ` · ${e.weather.tempC}° ${e.weather.label}` : ""}{e.place?.name ? ` · ${e.place.name}` : ""}</span>
                </div>
                <p className="text">{e.text}</p>
                {e.reply && <p className="reply">{e.reply}</p>}
                {e.asking && <p className="asked">Diane asked you something ›</p>}
              </a>
            ))}
          </section>
        ))
      )}
      <footer className="foot">
        <a className="link" href="#you">Settings</a>
      </footer>
    </main>
  );
}
