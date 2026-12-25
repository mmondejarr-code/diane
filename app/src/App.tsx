import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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
import Lucid from "./screens/Lucid";
import MoonPage from "./screens/MoonPage";
import Photo from "./screens/Photo";
import Stickers, { CollageEditor } from "./screens/Stickers";
import { fetchKeepsakes } from "./lib/keepsakes";
import { loadShelf } from "./lib/pictures";
import Later, { LetterView } from "./screens/Later";
import { listLetters, type Letter } from "./lib/letters";
import Lock from "./screens/Lock";
import Offline from "./screens/Offline";
import { lockSettings } from "./lib/lock";
import { currentUser, getProfile, allEntries, firstPage, supabase, type Entry, type Profile } from "./lib/db";
import { catchUp, setJournal, type Patch } from "./lib/compose";
import { adoptOldKeys, setDeviceUser } from "./lib/device";
import { t } from "./lib/i18n";

const byDate = (xs: Entry[]) => [...xs].sort((a, b) => b.created_at.localeCompare(a.created_at));
const ROUTES = /^(today|dream|entries|entry\/.+|patterns(\/.*)?|later(\/.+)?|moon|lucid|stickers|photo\/.+|collage\/.+|you|library)$/;
const route = () => { const r = location.hash.slice(1); return ROUTES.test(r) ? r : "today"; };

// A sign-in or password link that failed comes back with the reason in the address. Say it in words and clean the address.
const linkTrouble = (() => {
  const q = new URLSearchParams(location.hash.slice(1) + "&" + location.search.slice(1));
  if (!q.get("error") && !q.get("error_code")) return null;
  history.replaceState(null, "", location.pathname);
  return /expired|otp/.test(`${q.get("error_code")} ${q.get("error_description")}`)
    ? t("That link has expired or was already used. Ask for a new one.", "Ese enlace ya venció o ya se usó. Pide uno nuevo.")
    : t("That link didn't work. Try again.", "Ese enlace no funcionó. Inténtalo otra vez.");
})();
const hourKey = () => { const d = new Date(); return `${d.toDateString()} ${d.getHours()}`; };

// Where the paper sheet sits over the sky: low on Today and Dreams (the mirror on its edge), up for reading, auth for the door.
const sheetFor = (at: string) => (at === "today" || at === "dream" ? "low" : "up");
function place(sheet: string, night: boolean) {
  const h = document.documentElement;
  h.dataset.sheet = sheet;
  h.toggleAttribute("data-night", night);
}

export default function App() {
  const [boot, setBoot] = useState<"loading" | "ready" | "error">("loading");
  const [notice, setNotice] = useState(linkTrouble);
  const [, setHour] = useState(hourKey());
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [letters, setLetters] = useState<Letter[] | null>(null); // notes to the future self; null while the feature isn't set up
  const [total, setTotal] = useState(0);       // how many entries there are, loaded or not
  const [whole, setWhole] = useState(false);   // every entry is here
  const deleted = useRef(new Set<string>());
  const who = useRef<string | null>(null);     // whose entries are on screen
  const changes = useRef(0);                   // counts local changes, so a slow refresh never undoes one
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [at, setAt] = useState(route());
  const caught = useRef(false);
  const [locked, setLocked] = useState(() => !!lockSettings());

  // Changes to an entry that already exists. If it was deleted meanwhile, a late reply doesn't bring it back.
  const patch: Patch = (id, p) => { changes.current++; setEntries((xs) => byDate(xs.map((x) => (x.id === id ? { ...x, ...p } : x)))); };

  useEffect(() => setJournal(entries), [entries]);

  // Who is here, and everything of theirs, shown only once it has all arrived. `quiet` refreshes behind what's on screen.
  async function load(quiet = false) {
    const before = changes.current;
    try {
      if (supabase && !navigator.onLine) throw new Error("offline");
      const u = await currentUser();
      if (!u) { who.current = null; setDeviceUser(null); adoptOldKeys(); setUser(null); setProfile(null); setEntries([]); setBoot("ready"); return; }
      setDeviceUser(u.id); adoptOldKeys();
      let found: Letter[] | null = null;
      const [p, e] = await Promise.all([getProfile(), firstPage(), Promise.race([fetchKeepsakes().catch(() => {}), new Promise((ok) => setTimeout(ok, 3000))]), listLetters().then((x) => { found = x; }).catch(() => {})]);
      setLetters(found);
      if (quiet && changes.current !== before) return;
      if (who.current !== u.id || !quiet) loadShelf().catch((e) => console.warn(e));
      who.current = u.id;
      setProfile(p); setEntries(e.entries); setTotal(e.total); setUser(u); setBoot("ready");
      const more = e.total > e.entries.length;
      setWhole(!more);
      if (more) fetchRest(e.entries);
      if (!caught.current) { caught.current = true; catchUp(e.entries, p, patch); }
    } catch (e) { console.error(e); if (!quiet) setBoot("error"); }
  }

  // Where each screen was scrolled to, and which one an entry was opened from.
  const scrolls = useRef(new Map<string, number>()), now = useRef(at), landing = useRef(0), cameFrom = useRef("entries");
  useLayoutEffect(() => { window.scrollTo(0, landing.current); }, [at]);

  // The rest of a long journal arrives behind the first page. What changed or was deleted here meanwhile stays that way.
  async function fetchRest(first: Entry[], tries = 0) {
    const me = who.current;
    try {
      const all = await allEntries(first);
      if (who.current !== me) return;
      const had = new Set(first.map((e) => e.id));
      setEntries((now) => byDate([...now, ...all.filter((e) => !had.has(e.id) && !now.some((x) => x.id === e.id) && !deleted.current.has(e.id))]));
    } catch (e) {
      console.error(e);
      if (tries < 3) { setTimeout(() => who.current === me && fetchRest(first, tries + 1), 5000 * (tries + 1)); return; }
    }
    setWhole(true); // after the last try, better the newest entries than nothing
  }

  useEffect(() => {
    load();
    // The sky holds still; the sheet slides to its new height (a CSS transition on the one sheet that stays mounted).
    const onHash = () => {
      const from = now.current, to = route();
      if (from === to) return;
      scrolls.current.set(from, scrollY); now.current = to;
      // Coming back from an entry or a pattern, the list is where you left it. Anywhere else starts at the top.
      const back = (from.startsWith("entry/") && (to === "entries" || to.startsWith("patterns"))) || (from.startsWith("patterns/") && to.length < from.length && from.startsWith(to));
      landing.current = back ? scrolls.current.get(to) ?? 0 : 0;
      if (to.startsWith("entry/") && !/^(entry|photo)\//.test(from)) cameFrom.current = from;
      document.documentElement.removeAttribute("data-lift");
      setAt(to);
    };
    history.scrollRestoration = "manual";
    addEventListener("hashchange", onHash);
    // The app can stay open for days: the greeting, the moon and the day's reading follow the clock.
    const tick = () => setHour(hourKey());
    const clock = setInterval(tick, 60e3);
    // Lock again after a while in the background, and look for anything written elsewhere meanwhile.
    let away = 0;
    const onVis = () => {
      const s = lockSettings();
      if (document.hidden) { away = Date.now(); return; }
      tick();
      const gone = away ? Date.now() - away : 0;
      if (s && gone > s.minutes * 60e3) setLocked(true);
      if (supabase && who.current && gone > 10 * 60e3) load(true);
    };
    document.addEventListener("visibilitychange", onVis);
    const sub = supabase?.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") { setRecovering(true); setTimeout(() => load()); }
      // Supabase repeats SIGNED_IN whenever the app comes back to the front; only a different person matters.
      else if (event === "SIGNED_OUT" || (event === "SIGNED_IN" && who.current && session?.user.id !== who.current)) setTimeout(() => load());
    });
    return () => { removeEventListener("hashchange", onHash); clearInterval(clock); document.removeEventListener("visibilitychange", onVis); sub?.data.subscription.unsubscribe(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  if (boot === "loading") return shell("auth", <main className="page trouble"><p className="slow" role="status">{t("One moment. The night takes its time.", "Un momento. La noche se toma su tiempo.")}</p></main>);
  if (boot === "error") return locked && lockSettings() ? shell("up", <Lock onOpen={() => setLocked(false)} />) : shell("auth", <Offline onRetry={() => { setBoot("loading"); load(); }} />);
  if (recovering) return shell("auth", <NewPassword onDone={() => setRecovering(false)} />);
  if (!user) return shell("auth", <Welcome onIn={() => load()} notice={notice} />);
  if (locked && lockSettings()) return shell("up", <Lock onOpen={() => setLocked(false)} />);
  if (!profile || editing) return shell("up", <Onboarding initial={profile} onDone={(p) => { setProfile(p); setEditing(false); location.hash = "today"; }} onCancel={profile ? () => setEditing(false) : undefined} />);

  const saved = (e: Entry) => { changes.current++; setEntries((xs) => byDate([e, ...xs.filter((x) => x.id !== e.id)])); };
  const gone = (id: string) => { changes.current++; deleted.current.add(id); setEntries((xs) => xs.filter((x) => x.id !== id)); };
  const removed = (id: string) => { gone(id); location.hash = "entries"; };
  const open = at.startsWith("entry/") ? entries.find((e) => e.id === at.slice(6)) : undefined;
  const tab = at.startsWith("entry/") ? (cameFrom.current.startsWith("patterns") ? "patterns" : "entries") : at.startsWith("patterns") ? "patterns" : at.startsWith("later") || at === "moon" ? "today" : at === "lucid" ? "dream" : /^(stickers|photo|collage)/.test(at) ? "entries" : at;
  const changeLetters = (f: (xs: Letter[]) => Letter[]) => { changes.current++; setLetters((xs) => f(xs ?? [])); };
  const origin = cameFrom.current.startsWith("patterns/") ? { href: "#" + cameFrom.current, label: t("Pattern", "Patrón") } : { href: "#entries", label: t("Entries", "Entradas") };
  const me = <a className={"me" + (at === "you" || at === "library" ? " on" : "")} href={at === "you" ? "#today" : "#you"} aria-label={t("Settings", "Ajustes")}>{profile.name.trim()[0]?.toUpperCase() ?? "·"}</a>;
  return shell(sheetFor(at), (
    <>
      {at === "today" && <Today letters={letters} notice={notice} onNotice={() => setNotice(null)} whole={whole} profile={profile} entries={entries} onSaved={saved} onPatch={patch} onDeleted={gone} />}
      {at === "dream" && <Dream profile={profile} entries={entries} onSaved={saved} onPatch={patch} onDeleted={gone} />}
      {at === "entries" && <Entries entries={entries} total={whole ? entries.length : Math.max(total, entries.length)} whole={whole} />}
      {open && <EntryView key={open.id} entry={open} entries={entries} profile={profile} back={origin} onPatch={patch} onDelete={removed} />}
      {at.startsWith("entry/") && !open && !whole && <main className="page"><p className="sub">{t("One moment…", "Un momento…")}</p></main>}
      {at.startsWith("entry/") && !open && whole && <main className="page"><p className="sub">{t("That entry isn't here anymore.", "Esa entrada ya no está.")}</p><a className="link" href="#entries">‹ {t("Entries", "Entradas")}</a></main>}
      {at === "lucid" && <Lucid entries={entries} />}
      {at === "moon" && <MoonPage />}
      {at === "stickers" && <Stickers />}
      {at.startsWith("photo/") && <Photo key={at} id={at.slice(6)} />}
      {at.startsWith("collage/") && <CollageEditor key={at} id={at.slice(8)} />}
      {at === "later" && letters && <Later letters={letters} profile={profile} onChange={changeLetters} />}
      {at.startsWith("later/") && letters && <LetterView key={at} letter={letters.find((l) => l.id === at.slice(6))} onChange={changeLetters} />}
      {at.startsWith("later") && !letters && <main className="page"><p className="sub">{t("I can't reach your notes right now.", "Ahorita no alcanzo tus notas.")}</p><a className="link" href="#today">‹ {t("Today", "Hoy")}</a></main>}
      {at === "you" && <You profile={profile} onEditBirth={() => { setEditing(true); window.scrollTo(0, 0); }} />}
      {at.startsWith("patterns") && <Patterns entries={entries} whole={whole} profile={profile} at={at} />}
      {at === "library" && <Library />}
    </>
  ), <>{me}<Nav at={tab} dark={at === "dream"} /></>);
}
