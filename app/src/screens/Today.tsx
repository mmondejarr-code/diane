import Capture from "../components/Capture";
import Moon from "../components/Moon";
import type { Entry, Profile } from "../lib/db";
import { daysUntil, skyAt } from "../lib/sky";

function skyLine(): string {
  const s = skyAt();
  const lit = Math.round(s.illumination * 100);
  const full = daysUntil(s.nextFull), nw = daysUntil(s.nextNew);
  const next = full <= nw ? `Full in ${full === 0 ? "less than a day" : full === 1 ? "1 day" : full + " days"}` : `New in ${nw === 0 ? "less than a day" : nw === 1 ? "1 day" : nw + " days"}`;
  return `${s.phase} in ${s.moonSign}, ${lit}% lit. ${next}.${s.retrograde.length ? ` ${s.retrograde.join(" and ")} retrograde.` : ""}`;
}

export default function Today({ profile, entries, onSaved }: { profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void }) {
  const now = new Date();
  const s = skyAt(now, profile?.chart);
  const h = now.getHours();
  const hello = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 19 ? "Good afternoon" : "Good evening";
  const todays = entries.filter((e) => new Date(e.created_at).toDateString() === now.toDateString());
  return (
    <main className="page today">
      <header className="tab"><Moon phase={s.moonPhase} size={18} label={s.phase} />{s.phase} · {Math.round(s.illumination * 100)}% · {s.moonSign}</header>
      <h1>{hello}{profile ? `, ${profile.name.trim().split(/\s+/)[0]}` : ""}.</h1>
      <p className="sub">{todays.length ? "You already wrote today. Something else?" : "What's with you today?"}</p>
      <Capture kind="day" profile={profile} onSaved={onSaved} />
      <p className="sky">{skyLine()}{s.eclipse ? ` ${s.eclipse}.` : ""}</p>
      {s.transits?.[0] && <p className="sky">Today {s.transits[0].planet} is {s.transits[0].aspect === "opposite" ? "opposite" : s.transits[0].aspect} your {s.transits[0].natal}.</p>}
      {h < 11 && <a className="dreamlink" href="#dream">Did you dream? Tell me before it fades ›</a>}
    </main>
  );
}
