import { shownText } from "../lib/unglue";
import { useEffect, useMemo, useState } from "react";
import type { Entry, Profile } from "../lib/db";
import { askAbout, askedAbout, namedPatterns, needsReading, readPatterns, type Asked, type Named } from "../lib/compose";
import { DOTS, strengthWord, thisMoon, type Kind, type Pattern } from "../lib/findings";
import { usePatterns } from "../lib/counting";
import { lunarCycle } from "../lib/sky";
import { MAJORS, cardName } from "../lib/tarot";
import { useVoice, canListen } from "../lib/voice";
import { locale, t, ui } from "../lib/i18n";

const PLANT: Record<string, [string, string]> = {
  marigold: [t("Marigold", "Cempasúchil"), t("what you carry", "lo que cargas")], rue: [t("Rue", "Ruda"), t("boundaries", "los límites")],
  rosemary: [t("Rosemary", "Romero"), t("memory", "la memoria")], lavender: [t("Lavender", "Lavanda"), t("sleep", "el sueño")],
  yarrow: [t("Yarrow", "Milenrama"), t("the body", "el cuerpo")], mugwort: [t("Mugwort", "Artemisa"), t("dreams", "los sueños")],
  chamomile: [t("Chamomile", "Manzanilla"), t("anxiety", "la ansiedad")], sage: [t("Sage", "Salvia"), t("endings", "los finales")],
  damiana: [t("Damiana", "Damiana"), t("desire", "el deseo")], passionflower: [t("Passionflower", "Pasiflora"), t("a busy mind", "la mente acelerada")],
};
const DEFAULT_PLANT: Record<Kind, string> = { waking: "rosemary", dream: "mugwort", bridge: "lavender" };
const TREND = { growing: t("Growing", "Creciendo"), fading: t("Easing", "Bajando"), steady: t("Steady", "Estable") };
const GROUP: [Kind, string][] = [["waking", t("What keeps coming back", "Lo que vuelve")], ["dream", t("In your dreams", "En tus sueños")], ["bridge", t("From your days into your dreams", "De tus días a tus sueños")]];
const SKY = new Set(["moon", "element", "retrograde", "transit", "eclipse", "return", "lunar"]);
const NEED = 12;
const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric" });
const credit = <p className="tarot-credit">Tarot de Marseille, Conver 1760, {t("restored by", "restaurado por")} Tarot World Project · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p>;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const unescaped = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

// Diane's [[id]] citations become date links to the entry.
function Cited({ text, byId }: { text: string; byId: Map<string, Entry> }) {
  return <>{text.split(/(\[\[[^\]]+\]\])/).map((part, i) => {
    const m = part.match(/^\[\[(.+)\]\]$/), e = m && byId.get(m[1]);
    return m ? (e ? <a key={i} className="lk" href={"#entry/" + e.id}>{date(e.created_at)}</a> : null) : <span key={i}>{part}</span>;
  })}</>;
}

export default function Patterns({ entries, profile, at, whole }: { whole: boolean; entries: Entry[]; profile: Profile | null; at: string }) {
  const counted = usePatterns(entries, profile?.chart, whole && entries.length >= NEED), found = counted ?? { waking: [], dream: [], bridge: [] };
  const all = [...found.waking, ...found.dream, ...found.bridge];
  const [named, setNamed] = useState<Record<string, Named>>(namedPatterns());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const todo = needsReading(all, named);
  const [, raw, sub] = at.split("/"); // split first: the id itself may carry a slash
  const id = raw ? unescaped(raw) : undefined;
  const open = id ? all.find((p) => p.id === id) : undefined;

  async function read() {
    setBusy(true); setErr(null);
    try { await readPatterns(all, entries, setNamed); setNamed(namedPatterns()); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  // Read automatically when there's something new, once there are already readings to show while waiting.
  useEffect(() => { if (counted && todo.length && Object.keys(named).length && entries.length >= NEED) read(); }, [!!counted]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!whole || (!counted && entries.length >= NEED)) return (
    <main className="page patterns">
      <h1>{t("Patterns", "Patrones")}</h1>
      <p className="reading-wait">{t("Gathering the whole journal before I count.", "Junto todo el diario antes de contar.")}</p>
    </main>
  );
  if (entries.length < NEED) return (
    <main className="page patterns">
      <p className="lab">{t(`${entries.length} of ${NEED} entries`, `${entries.length} de ${NEED} entradas`)}</p>
      <h1>{t("Patterns", "Patrones")}</h1>
      <div className="empty">
        <p>{t("Ask me again in a few weeks.", "Pregúntame otra vez en unas semanas.")}</p>
        <p className="fine">{t("Patterns need a record to stand on. I count before I talk.", "Los patrones necesitan un registro en qué apoyarse. Primero cuento, luego hablo.")}</p>
      </div>
    </main>
  );

  if (open && sub === "card" && named[open.id]?.card) return <CardPage p={open} n={named[open.id]} byId={byId} />;
  if (open) return <PatternPage p={open} n={named[open.id]} entries={entries} byId={byId} />;

  const moon = thisMoon(entries, lunarCycle(new Date()).start);
  const first = entries[entries.length - 1];
  const skyFinds = all.flatMap((p) => p.findings.filter((f) => SKY.has(f.variable) && f.strength >= 2).map((f) => ({ p, f })))
    .sort((a, b) => b.f.strength - a.f.strength || a.f.p - b.f.p).slice(0, 4);
  return (
    <main className="page patterns">
      <p className="lab">{t(`${entries.length} entries`, `${entries.length} entradas`)}</p>
      <h1>{t("Patterns", "Patrones")}</h1>
      <p className="sub">{t(`From everything since ${new Date(first.created_at).toLocaleDateString(locale, { month: "long", year: "numeric" })}.`, `De todo desde ${new Date(first.created_at).toLocaleDateString(locale, { month: "long", year: "numeric" })}.`)}</p>

      <div className="ptop">
        <p className="lab accent">{t("This moon, so far", "Esta luna, hasta ahora")}</p>
        <p>{moon.n === 0 ? t("Nothing yet since the new moon. The page is blank and patient.", "Nada desde la luna nueva. La página está en blanco y tiene paciencia.")
          : t(`${moon.n} ${moon.n === 1 ? "entry" : "entries"}${moon.dreams ? `, ${moon.dreams} of them dreams` : ""}, since the new moon.`, `${moon.n} ${moon.n === 1 ? "entrada" : "entradas"}${moon.dreams ? `, ${moon.dreams} de ellas sueños` : ""}, desde la luna nueva.`)
          + (moon.top.length ? t(` On your mind: ${moon.top.join(", ")}.`, ` En tu cabeza: ${moon.top.join(", ")}.`) : "")}</p>
      </div>

      {!Object.keys(named).length && !busy && <button className="btn wide" onClick={read}>{t("Read my patterns", "Lee mis patrones")}</button>}
      {busy && <p className="reading-wait">{t(`Diane is going through ${entries.length} entries. Slowly, for effect.`, `Diane está revisando ${entries.length} entradas. Despacio, para darle drama.`)}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      {all.length === 0 && <p className="sub">{t("Nothing I'd stand behind yet. Keep going.", "Todavía nada que pueda sostener. Sigue.")}</p>}
      {GROUP.map(([kind, label]) => found[kind].length > 0 && (
        <section key={kind}>
          <p className="lab plab">{label}</p>
          {found[kind].map((p) => {
            const n = named[p.id], plant = n?.plant ?? DEFAULT_PLANT[kind];
            return (
              <a key={p.id} className="pat" href={"#patterns/" + encodeURIComponent(p.id)}>
                <img src={`/plants/${plant}.webp`} alt="" width={64} height={102} />
                <div>
                  <p className="pn">{n?.title ?? cap(p.shown)}<span>{TREND[p.trend]}</span></p>
                  {n && <p className="pr">{n.reading}</p>}
                  <p className="pm"><span>{kind === "waking" ? t(`${p.count} entries`, `${p.count} entradas`) : t(`${p.count} dreams`, `${p.count} sueños`)}</span>
                    {n?.key ? <span className="key">✦ {n.key}</span> : <span>{DOTS[p.strength]}</span>}</p>
                </div>
              </a>
            );
          })}
        </section>
      ))}

      {skyFinds.length > 0 && <>
        <p className="lab plab">{t("You and the sky", "Tú y el cielo")}</p>
        <div className="finds">
          {skyFinds.map(({ p, f }) => (
            <a key={p.id + f.label} className="fd" href={"#patterns/" + encodeURIComponent(p.id)}>
              <p className="ft">{named[p.id]?.title ?? cap(p.shown)}<span className="st"><em>{DOTS[f.strength]}</em>{strengthWord(f.strength)}</span></p>
              <p>{f.text}.</p>
            </a>
          ))}
        </div>
        <p className="fine">{t("The sky never causes anything. It keeps meeting your patterns, and I keep count.", "El cielo no causa nada. Se sigue encontrando con tus patrones, y yo llevo la cuenta.")}</p>
      </>}
    </main>
  );
}

function PatternPage({ p, n, entries, byId }: { p: Pattern; n?: Named; entries: Entry[]; byId: Map<string, Entry> }) {
  const plant = PLANT[n?.plant ?? DEFAULT_PLANT[p.kind]];
  const [all, setAll] = useState(false);
  const shown = p.evidence.map((id) => byId.get(id)).filter(Boolean) as Entry[];
  return (
    <main className="page patterns pattern">
      <a className="link back" href="#patterns">‹ {t("Patterns", "Patrones")}</a>
      <p className="plant">{plant[0]} · {plant[1]}</p>
      <h1>{n?.title ?? cap(p.shown)}</h1>
      <p className="status">{p.kind === "waking" ? t(`In ${p.count} of ${p.pool} day entries`, `En ${p.count} de ${p.pool} entradas de día`) : t(`In ${p.count} of ${p.pool} dreams`, `En ${p.count} de ${p.pool} sueños`)} · {TREND[p.trend]}</p>
      {n && <p className="pread">{n.reading}</p>}

      <p className="lab plab">{t("When it shows up", "Cuándo aparece")}</p>
      {p.findings.length ? (
        <ul className="when-list">
          {p.findings.map((f) => <li key={f.label}><span className="st"><em>{DOTS[f.strength]}</em>{strengthWord(f.strength)}</span><p>{f.text}.</p></li>)}
        </ul>
      ) : <p className="fine">{t("Nothing in the sky or the calendar stands out yet. More entries will tell.", "Nada en el cielo ni en el calendario destaca todavía. Más entradas lo dirán.")}</p>}

      {n?.question && <div className="sit"><p className="lab">{t("To sit with", "Para pensarlo")}</p><p>{n.question}</p>
        {n.card && MAJORS[n.card.n] && (
          <a className="sit-card" href={`#patterns/${encodeURIComponent(p.id)}/card`}>
            <img src={`/tarot/${String(n.card.n).padStart(2, "0")}.webp`} alt="" width={52} height={92} />
            <span><span className="lab">{t("An image for it", "Una imagen para esto")}</span><b>{MAJORS[n.card.n].roman ? MAJORS[n.card.n].roman + " · " : ""}{cardName(n.card.n, ui)}</b><i>{t("What the card says about this ›", "Lo que la carta dice de esto ›")}</i></span>
          </a>
        )}
      </div>}

      <p className="lab plab">{t("Where it shows up", "Dónde aparece")}</p>
      {(all ? shown : shown.slice(0, 5)).map((e) => (
        <a key={e.id} href={"#entry/" + e.id} className={"entry " + e.kind}>
          <div className="meta"><span>{date(e.created_at)}{e.kind === "dream" ? t(" · dream", " · sueño") : ""}</span></div>
          <p className="text">{shownText(e)}</p>
        </a>
      ))}
      {shown.length > 5 && !all && <button className="link" onClick={() => setAll(true)}>{t(`Show all ${shown.length}`, `Ver las ${shown.length}`)}</button>}

      <Ask p={p} n={n} entries={entries} byId={byId} />
    </main>
  );
}

function Ask({ p, n, entries, byId }: { p: Pattern; n?: Named; entries: Entry[]; byId: Map<string, Entry> }) {
  const [talk, setTalk] = useState<Asked[]>(askedAbout(p.id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const v = useVoice();
  const ideas = [t("Why might this happen?", "¿Por qué pasará esto?"), t("When did it start?", "¿Cuándo empezó?"), t("What's different when it doesn't?", "¿Qué cambia cuando no pasa?"), t("Could it be chance?", "¿Podría ser casualidad?")];
  async function ask(q: string) {
    if (!q.trim() || busy) return;
    if (v.listening) v.stop();
    setBusy(true); setErr(null);
    try { setTalk(await askAbout(p, n, entries, q.trim())); v.setText(""); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  return (
    <section className="ask">
      <p className="lab plab">{t("Ask Diane about this", "Pregúntale a Diane sobre esto")}</p>
      {talk.length === 0 && <div className="filters">{ideas.map((q) => <button key={q} onClick={() => ask(q)} disabled={busy}>{q}</button>)}</div>}
      <div className="thread">
        {talk.map((x, i) => x.who === "you" ? <p key={i} className="you">{x.text}</p> : <p key={i} className="reply"><Cited text={x.text} byId={byId} /></p>)}
        {busy && <p className="listening">{t("Diane is checking the entries…", "Diane está revisando las entradas…")}</p>}
        {err && <p className="err" role="alert">{err}</p>}
        {v.trouble && <p className="fine" role="alert">{v.trouble}</p>}
      </div>
      <div className="answer">
        <textarea value={v.text} onChange={(e) => v.setText(e.target.value)} rows={2} placeholder={t("Ask anything about this pattern…", "Pregunta lo que quieras de este patrón…")} />
        <div className="row start">
          {canListen && <button className={"mic" + (v.listening ? " on" : "")} onClick={() => (v.listening ? v.stop() : v.start())} aria-label={v.listening ? t("Stop", "Detener") : t("Ask by voice", "Preguntar con la voz")}>
            {v.listening ? <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
              : <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}
          </button>}
          <button className="btn" onClick={() => ask(v.text)} disabled={!v.text.trim() || busy}>{t("Ask", "Preguntar")}</button>
        </div>
      </div>
    </section>
  );
}

function CardPage({ p, n, byId }: { p: Pattern; n: Named; byId: Map<string, Entry> }) {
  const c = n.card!, m = MAJORS[c.n];
  const links = c.echoIds.map((id) => byId.get(id)).filter(Boolean) as Entry[];
  return (
    <main className="page patterns tcard">
      <a className="link back" href={"#patterns/" + encodeURIComponent(p.id)}>‹ {n.title}</a>
      <div className="tc-hero">
        <img src={`/tarot/${String(c.n).padStart(2, "0")}.webp`} width={400} height={712} alt={`${m.roman} ${m.fr || cardName(c.n, ui)}, Tarot de Marseille, Conver 1760`} />
        <p className="lab">{m.roman ? m.roman + " · " : ""}{m.fr || t("The Nameless Arcanum", "El Arcano sin nombre")}</p>
        <h2>{cardName(c.n, ui)}</h2>
      </div>
      <p className="lab plab">{t("What the card holds", "Lo que la carta guarda")}</p>
      <p className="pread">{c.holds}</p>
      <p className="lab plab">{t("How it echoes your pattern", "Cómo hace eco de tu patrón")}</p>
      <p className="pread">{c.echo}</p>
      {links.length > 0 && <p className="fine">{t("From", "De")} {links.map((e, i) => <span key={e.id}>{i ? ", " : ""}<a className="lk" href={"#entry/" + e.id}>{date(e.created_at)}</a></span>)}</p>}
      {c.invitation && <div className="sit"><p className="lab">{t("The invitation", "La invitación")}</p><p>{c.invitation}</p></div>}
      {credit}
      <p className="fine center">{t("An image to think with, never a verdict.", "Una imagen para pensar, nunca un veredicto.")}</p>
    </main>
  );
}
