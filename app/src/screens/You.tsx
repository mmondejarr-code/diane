import { useEffect, useState } from "react";
import { isAdmin } from "../lib/library";
import { deleteEverything, exportAll, signOut, type Profile } from "../lib/db";
import { SIGNS } from "../lib/sky";

export default function You({ profile, onEditBirth }: { profile: Profile; onEditBirth: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => { isAdmin().then(setAdmin); }, []);
  const sign = (n: string) => profile.chart.planets.find((p) => p.name === n)?.sign;
  const rising = profile.chart.asc != null ? SIGNS[Math.floor(profile.chart.asc / 30)] : null;

  async function download() {
    const blob = new Blob([JSON.stringify(await exportAll(), null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `diane-${new Date().toISOString().slice(0, 10)}.json` });
    a.click(); URL.revokeObjectURL(a.href);
  }

  async function wipe() {
    if (!confirm("Delete your account and every entry? This can't be undone.")) return;
    if (prompt('Type "delete" to confirm.') !== "delete") return;
    const e = await deleteEverything();
    if (e) setErr(e); else { location.hash = ""; location.reload(); }
  }

  return (
    <main className="page you">
      <a className="link back" href="#entries">‹ Entries</a>
      <h1>{profile.name}</h1>
      <p className="sub">Sun in {sign("Sun")}, Moon in {sign("Moon")}{rising ? `, rising ${rising}` : ""}. Born {new Date(profile.birth_date + "T12:00").toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}{profile.birth_time ? ` at ${profile.birth_time}` : ""} in {profile.birth_place.name}.</p>
      <ul className="settings">
        <li><button className="link" onClick={onEditBirth}>Edit birth data</button></li>
        {admin && <li><a className="link" href="#library">Library</a><span className="fine">Diane's books. Only admins see this.</span></li>}
        <li><button className="link" onClick={download}>Export my data</button><span className="fine">Every entry, reply and chart, as one file.</span></li>
        <li><button className="link" onClick={async () => { await signOut(); location.hash = ""; location.reload(); }}>Sign out</button></li>
        <li><button className="link danger" onClick={wipe}>Delete my account and everything in it</button></li>
      </ul>
      {err && <p className="err">{err}</p>}
    </main>
  );
}
