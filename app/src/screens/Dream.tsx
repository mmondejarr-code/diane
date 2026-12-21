import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";

export default function Dream({ profile, onSaved }: { profile: Profile | null; onSaved: (e: Entry) => void }) {
  return (
    <main className="dream">
      <div className="lead"><h1>Before it fades,<br />tell me the dream.</h1>
      <p className="sub">Leave the porch light on. Fragments count.</p></div>
      <Capture kind="dream" profile={profile} onSaved={onSaved} dark />
    </main>
  );
}
