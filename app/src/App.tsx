import { useEffect, useRef, useState, type ReactNode } from "react";
import Nav from "./components/Nav";
import Sky from "./components/Sky";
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
import { catchUp, type Patch } from "./lib/compose";
import { setDeviceUser } from "./lib/device";
import { t } from "./lib/i18n";

const byDate = (xs: Entry[]) => [...xs].sort((a, b) => b.created_at.localeCompare(a.created_at));
const route = () => location.hash.slice(1) || "today";
// Where the paper sheet sits over the sky: low on Today and Dreams (the mirror on its edge), up for reading, auth for the door.
const sheetFor = (at: string) => (at === "today" || at === "dream" ? "low" : "up");
function place(sheet: string, night: boolean) {
  const h = document.documentElement;
  h.dataset.sheet = sheet;
  h.toggleAttribute("data-night", night);
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [at, setAt] = useState(route());
  const caught = useRef(false);
  const [locked, setLocked] = useState(() => !!lockSettings());

  // Changes to an entry that already exists. If it was deleted meanwhile, a late reply doesn't bring it back.
  const patch: Patch = (id, p) => setEntries((xs) => byDate(xs.map((x) => (x.id === id ? { ...x, ...p } : x))));

  async function load() {
    const u = await currentUser();
    setDeviceUser(u?.id);
    setUser(u);
    if (u) {
      const [p, e] = await Promise.all([getProfile(), listEntries()]);
      setProfile(p); setEntries(e);
      if (!caught.current) { caught.current = true; catchUp(e, p, patch); }
    }
    setReady(true);
  }

  useEffect(() => {
    load();
    // The sky holds still; the sheet slides to its new height (a CSS transition on the one sheet that stays mounted).
    const onHash = () => { setAt(route()); window.scrollTo(0, 0); document.documentElement.removeAttribute("data-lift"); };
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

  // One sky, one sheet: screens change inside the sheet, and the sheet moves.
  const shell = (sheet: string, body: ReactNode, extra?: ReactNode) => {
    place(sheet, sheet === "low" && at === "dream");
    return (
      <>
        <Sky initial={sheet} />
        {extra}
        <div className="sheet">{body}</div>
      </>
    );
  };

  // The settings circle stays in its corner, out of the way while you scroll down through text, back when you scroll up.
  useEffect(() => {
    let last = scrollY;
    const on = () => {
      const y = scrollY, h = document.documentElement;
      if (y < 40 || y < last - 4) h.removeAttribute("data-scrolling");
      else if (y > last + 4) h.setAttribute("data-scrolling", "");
      last = y;
    };
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  if (!ready) return shell("auth", null);
  if (recovering) return shell("auth", <NewPassword onDone={() => setRecovering(false)} />);
  if (!user) return shell("auth", <Welcome onIn={load} />);
  if (locked && lockSettings()) return shell("up", <Lock onOpen={() => setLocked(false)} />);
  if (!profile || editing) return shell("up", <Onboarding initial={profile} onDone={(p) => { setProfile(p); setEditing(false); location.hash = "today"; }} />);

  const saved = (e: Entry) => setEntries((xs) => byDate([e, ...xs.filter((x) => x.id !== e.id)]));
  const gone = (id: string) => setEntries((xs) => xs.filter((x) => x.id !== id));
  const removed = (id: string) => { gone(id); location.hash = "entries"; };
  const open = at.startsWith("entry/") ? entries.find((e) => e.id === at.slice(6)) : undefined;
  const tab = at.startsWith("entry/") || at === "you" || at === "library" ? "entries" : at.startsWith("patterns") ? "patterns" : at;
  const me = <a className={"me" + (at === "you" || at === "library" ? " on" : "")} href={at === "you" ? "#today" : "#you"} aria-label={t("Settings", "Ajustes")}>{profile.name.trim()[0]?.toUpperCase() ?? "·"}</a>;
  return shell(sheetFor(at), (
    <>
      {at === "today" && <Today profile={profile} entries={entries} onSaved={saved} onPatch={patch} onDeleted={gone} />}
      {at === "dream" && <Dream profile={profile} entries={entries} onSaved={saved} onPatch={patch} onDeleted={gone} />}
      {at === "entries" && <Entries entries={entries} />}
      {open && <EntryView key={open.id} entry={open} entries={entries} profile={profile} onPatch={patch} onDelete={removed} />}
      {at.startsWith("entry/") && !open && <main className="page"><p className="sub">{t("That entry isn't here anymore.", "Esa entrada ya no está.")}</p><a className="link" href="#entries">‹ {t("Entries", "Entradas")}</a></main>}
      {at === "you" && <You profile={profile} onEditBirth={() => setEditing(true)} />}
      {at.startsWith("patterns") && <Patterns entries={entries} profile={profile} at={at} />}
      {at === "library" && <Library />}
    </>
  ), <>{me}<Nav at={tab} dark={at === "dream"} /></>);
}
