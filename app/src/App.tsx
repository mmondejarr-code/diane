import { flushSync } from "react-dom";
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
import Lock from "./screens/Lock";
import { lockSettings } from "./lib/lock";
import { currentUser, getProfile, listEntries, supabase, type Entry, type Profile } from "./lib/db";
import { t } from "./lib/i18n";

const route = () => location.hash.slice(1) || "today";

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [at, setAt] = useState(route());
  const [locked, setLocked] = useState(() => !!lockSettings());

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
    // Where the browser does view transitions, they replace the per-screen entrance animation for good
    // (switching it off and on again around each change made the screen play twice and blink).
    if ("startViewTransition" in document) document.documentElement.classList.add("vt");
    load();
    const onHash = () => {
      const go = () => { setAt(route()); window.scrollTo(0, 0); };
      // Between Today and Dreams the mirror holds still and the room changes around it.
      const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
      if (!d.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return go();
      document.documentElement.dataset.to = route() === "dream" ? "night" : "paper";
      d.startViewTransition(() => flushSync(go));
    };
    addEventListener("hashchange", onHash);
    // Lock again after a while in the background.
    let away = 0;
    const onVis = () => {
      const s = lockSettings();
      if (document.hidden) away = Date.now();
      else if (s && away && Date.now() - away > s.minutes * 60e3) setLocked(true);
    };
    document.addEventListener("visibilitychange", onVis);
    const sub = supabase?.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") setRecovering(true); load(); });
    return () => { removeEventListener("hashchange", onHash); document.removeEventListener("visibilitychange", onVis); sub?.data.subscription.unsubscribe(); };
  }, []);

  if (!ready) return <main className="dream" />;
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  if (!user) return <Welcome onIn={load} />;
  if (locked && lockSettings()) return <Lock onOpen={() => setLocked(false)} />;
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
      {at.startsWith("entry/") && !open && <main className="page"><p className="sub">{t("That entry isn't here anymore.", "Esa entrada ya no está.")}</p><a className="link" href="#entries">‹ {t("Entries", "Entradas")}</a></main>}
      {at === "you" && <You profile={profile} onEditBirth={() => setEditing(true)} />}
      {at === "patterns" && <Patterns entries={entries} />}
      {at === "library" && <Library />}
      <Nav at={tab} dark={at === "dream"} />
    </>
  );
}
