import { useEffect, useState } from "react";
import Nav from "./components/Nav";
import Welcome from "./screens/Welcome";
import Onboarding from "./screens/Onboarding";
import Today from "./screens/Today";
import Dream from "./screens/Dream";
import Entries from "./screens/Entries";
import Patterns from "./screens/Patterns";
import { currentUser, getProfile, listEntries, supabase, type Entry, type Profile } from "./lib/db";

const route = () => location.hash.slice(1) || "today";

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [at, setAt] = useState(route());

  async function load() {
    const u = await currentUser();
    setUser(u);
    if (u) {
      const [p, e] = await Promise.all([getProfile(), listEntries()]);
      setProfile(p); setEntries(e);
    }
    setReady(true);
  }

  useEffect(() => {
    load();
    const onHash = () => { setAt(route()); window.scrollTo(0, 0); };
    addEventListener("hashchange", onHash);
    const sub = supabase?.auth.onAuthStateChange(() => load());
    return () => { removeEventListener("hashchange", onHash); sub?.data.subscription.unsubscribe(); };
  }, []);

  if (!ready) return <main className="dream" />;
  if (!user) return <Welcome onIn={load} />;
  if (!profile || editing) return <Onboarding initial={profile} onDone={(p) => { setProfile(p); setEditing(false); location.hash = "today"; }} />;

  const saved = (e: Entry) => setEntries((xs) => [e, ...xs.filter((x) => x.id !== e.id)]);
  const dark = at === "dream";
  return (
    <>
      {at === "today" && <Today profile={profile} entries={entries} onSaved={saved} />}
      {at === "dream" && <Dream profile={profile} onSaved={saved} />}
      {at === "entries" && <Entries entries={entries} onEditBirth={() => setEditing(true)} />}
      {at === "patterns" && <Patterns entries={entries} />}
      <Nav at={at} dark={dark} />
    </>
  );
}
