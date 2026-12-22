import Capture from "../components/Capture";
import Moon from "../components/Moon";
import type { Entry, Profile } from "../lib/db";
import { useEffect, useState } from "react";
import { daysUntil, skyAt } from "../lib/sky";
import { todaysReading, type Reading } from "../lib/compose";

function skyLine(): string {
  const s = skyAt();
  const lit = Math.round(s.illumination * 100);
  const full = daysUntil(s.nextFull), nw = daysUntil(s.nextNew);
  const next = full <= nw ? `Full in ${full === 0 ? "less than a day" : full === 1 ? "1 day" : full + " days"}` : `New in ${nw === 0 ? "less than a day" : nw === 1 ? "1 day" : nw + " days"}`;
  return `${s.phase} in ${s.moonSign}, ${lit}% lit. ${next}.${s.retrograde.length ? ` ${s.retrograde.join(" and ")} retrograde.` : ""}`;
}

// The moon in everyday words: how far the next full or new moon is, and what the sign it's in is about.
const SIGN_SENSE: Record<string, string> = {
  Aries: "the sign of starting things", Taurus: "the sign of comfort and the body", Gemini: "the sign of talk and curiosity",
  Cancer: "the sign of home and feelings", Leo: "the sign of play and being seen", Virgo: "the sign of order and care",
  Libra: "the sign of balance and other people", Scorpio: "the sign of depth and what's hidden", Sagittarius: "the sign of adventure and big ideas",
  Capricorn: "the sign of work and structure", Aquarius: "the sign of friends and the new", Pisces: "the sign of dreams and letting go",
};
function moonCountdown(full: string, fresh: string, now: Date) {
  const days = (iso: string) => { const d = new Date(iso); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); };
  const [name, n] = days(full) <= days(fresh) ? ["Full moon", days(full)] : ["New moon", days(fresh)];
  return n <= 0 ? `${name} tonight` : n === 1 ? `${name} tomorrow` : `${name} in ${n} days`;
}

export default function Today({ profile, entries, onSaved }: { profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void }) {
  const now = new Date();
  const s = skyAt(now, profile?.chart);
  const h = now.getHours();
  const hello = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 19 ? "Good afternoon" : "Good evening";
  const [reading, setReading] = useState<Reading | null | "loading">("loading");
  const [more, setMore] = useState(false);
  const [readErr, setReadErr] = useState<string | null>(null);
  useEffect(() => {
    if (!profile?.chart) return setReading(null);
    let live = true;
    todaysReading(profile, entries).then((r) => live && setReading(r)).catch((e) => { if (live) { setReading(null); setReadErr(e?.message ?? "unknown error"); } });
    return () => { live = false; };
  }, [profile?.chart?.utc]); // eslint-disable-line react-hooks/exhaustive-deps
  const todays = entries.filter((e) => new Date(e.created_at).toDateString() === now.toDateString());
  return (
    <main className="page today">
      <div className="lead">
      <button className="tab" onClick={() => document.getElementById("sky")?.scrollIntoView({ behavior: "smooth" })} aria-label="Read what today's sky means for you">
        <span className="tab-main"><Moon phase={s.moonPhase} size={26} label={s.phase} />{moonCountdown(s.nextFull, s.nextNew, now)}</span>
        <span className="tab-sub">in {s.moonSign}, {SIGN_SENSE[s.moonSign] ?? "its own sign"}</span>
      </button>
      <h1>{hello}{profile ? `, ${profile.name.trim().split(/\s+/)[0]}` : ""}.</h1>
      <p className="sub">{todays.length ? "You already wrote today. Something else?" : "What's with you today?"}</p>
      </div>
      <Capture kind="day" profile={profile} onSaved={onSaved} />
      {/* What the sky means for this person comes first; the raw positions sit under it as fine print. */}
      <section className="reading" id="sky" aria-label="Your sky today">
        <h2 className="reading-label">Your sky today</h2>
        {reading === "loading" && profile?.chart && <p className="reading-wait">Diane is reading your sky…</p>}
        {readErr && <p className="reading-wait quiet">Your sky reading didn't come through: {readErr}</p>}
        {reading && reading !== "loading" && <p className="reading-text">{reading.line}</p>}
        {reading && reading !== "loading" && (more
          ? <p className="reading-more">{reading.more}</p>
          : <button className="link reading-open" onClick={() => setMore(true)}>Tell me more ›</button>)}
        <p className="sky">{skyLine()}{s.eclipse ? ` ${s.eclipse}.` : ""}</p>
        {s.transits?.[0] && <p className="sky">{s.transits[0].planet} {s.transits[0].aspect} your natal {s.transits[0].natal}.</p>}
        {reading && reading !== "loading" && reading.sources.length > 0 && <p className="reading-src">From {reading.sources.map((s) => `“${s}”`).join(", ")}</p>}
      </section>
      {h < 11 && <a className="dreamlink" href="#dream">Did you dream? Tell me before it fades ›</a>}
    </main>
  );
}
