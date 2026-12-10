import Capture from "../components/Capture";
import Moon from "../components/Moon";
import type { Entry, Profile } from "../lib/db";
import { daysUntil, skyAt } from "../lib/sky";

function banner(h: number) { return h >= 5 && h < 9 ? "dawn" : h >= 9 && h < 18 ? "day" : "night"; }

function skyLine(): string {
  const s = skyAt();
  const lit = Math.round(s.illumination * 100);
  const full = daysUntil(s.nextFull), nw = daysUntil(s.nextNew);
  const next = full <= nw ? `Full in ${full === 0 ? "less than a day" : full === 1 ? "1 day" : full + " days"}` : `New in ${nw === 0 ? "less than a day" : nw === 1 ? "1 day" : nw + " days"}`;
  return `${s.phase} in ${s.moonSign}, ${lit}% lit. ${next}.${s.retrograde.length ? ` ${s.retrograde.join(" and ")} retrograde.` : ""}`;
}

export default function Today({ profile, entries, onSaved }: { profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void }) {
  const now = new Date();
  const s = skyAt(now);
  const h = now.getHours();
  const hello = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 19 ? "Good afternoon" : "Good evening";
  const todays = entries.filter((e) => new Date(e.created_at).toDateString() === now.toDateString());
  return (
    <main className="paper today">
      <header className="banner" style={{ backgroundImage: `url(/art/home-${banner(h)}.webp)` }}>
        <span className="tab"><Moon phase={s.moonPhase} size={18} label={s.phase} />{s.phase} · {s.moonSign}</span>
      </header>
      <h1>{hello}{profile ? `, ${profile.name}` : ""}.</h1>
      <p className="sub">{todays.length ? "You already wrote today. Something else?" : "What's with you today?"}</p>
      <Capture kind="day" profile={profile} onSaved={onSaved} />
      <p className="sky">{skyLine()}</p>
      {h < 11 && <a className="dreamlink" href="#dream">Did you dream? Tell me before it fades ›</a>}
    </main>
  );
}
