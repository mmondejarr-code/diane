import { useEffect, useState } from "react";
import Nav from "./components/Nav";
import Welcome from "./screens/Welcome";
import Onboarding from "./screens/Onboarding";
import Today from "./screens/Today";
import Dream from "./screens/Dream";
import Entries from "./screens/Entries";
import EntryView from "./screens/EntryView";
import Patterns from "./screens/Patterns";
import You from "./screens/You";
import Library from "./screens/Library";
import NewPassword from "./screens/NewPassword";
import { currentUser, getProfile, listEntries, supabase, type Entry, type Profile } from "./lib/db";

const route = () => location.hash.slice(1) || "today";

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [recovering, setRecovering] = useState(false);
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
    const sub = supabase?.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") setRecovering(true); load(); });
    return () => { removeEventListener("hashchange", onHash); sub?.data.subscription.unsubscribe(); };
  }, []);

  if (!ready) return <main className="dream" />;
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  if (!user) return <Welcome onIn={load} />;
  if (!profile || editing) return <Onboarding initial={profile} onDone={(p) => { setProfile(p); setEditing(false); location.hash = "today"; }} />;

  const byDate = (xs: Entry[]) => xs.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const saved = (e: Entry) => setEntries((xs) => byDate([e, ...xs.filter((x) => x.id !== e.id)]));
  const removed = (id: string) => { setEntries((xs) => xs.filter((x) => x.id !== id)); location.hash = "entries"; };
  const open = at.startsWith("entry/") ? entries.find((e) => e.id === at.slice(6)) : undefined;
  const tab = at.startsWith("entry/") || at === "you" || at === "library" ? "entries" : at;
  return (
    <>
      {at === "today" && <Today profile={profile} entries={entries} onSaved={saved} />}
      {at === "dream" && <Dream profile={profile} onSaved={saved} />}
      {at === "entries" && <Entries entries={entries} />}
      {open && <EntryView key={open.id + open.created_at} entry={open} entries={entries} profile={profile} onChange={saved} onDelete={removed} />}
      {at.startsWith("entry/") && !open && <main className="page"><p className="sub">That entry isn't here anymore.</p><a className="link" href="#entries">‹ Entries</a></main>}
      {at === "you" && <You profile={profile} onEditBirth={() => setEditing(true)} />}
      {at === "patterns" && <Patterns entries={entries} />}
      {at === "library" && <Library />}
      <Nav at={tab} dark={at === "dream"} />
    </>
  );
}
