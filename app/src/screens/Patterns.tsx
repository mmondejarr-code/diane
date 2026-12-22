import { useState } from "react";
import type { Entry } from "../lib/db";
import { readPatterns } from "../lib/compose";
import { MAJORS, cardName } from "../lib/tarot";
import { locale, t, ui } from "../lib/i18n";

// Each pattern keeps its plant; the art comes later, the name and meaning now.
const PLANT: Record<string, string> = ui === "es"
  ? { marigold: "Cempasúchil · lo que cargas", rue: "Ruda · los límites", rosemary: "Romero · la memoria", lavender: "Lavanda · el sueño", yarrow: "Milenrama · el cuerpo", mugwort: "Artemisa · los sueños", chamomile: "Manzanilla · la ansiedad", sage: "Salvia · los finales", damiana: "Damiana · el deseo", passionflower: "Pasiflora · la mente acelerada" }
  : { marigold: "Marigold · what you carry", rue: "Rue · boundaries", rosemary: "Rosemary · memory", lavender: "Lavender · sleep", yarrow: "Yarrow · the body", mugwort: "Mugwort · dreams", chamomile: "Chamomile · anxiety", sage: "Sage · endings", damiana: "Damiana · desire", passionflower: "Passionflower · a busy mind" };

interface P { title: string; reading: string; plant: string; question: string; archetype?: { card: number; line: string } | null; evidence: string[]; counter: string[]; status: "holds" | "hunch" | "no_difference"; count: string }
const NEED = 12;
const STATUS = { holds: t("Holds", "Se sostiene"), hunch: t("Diane is noticing…", "Diane lo está notando…"), no_difference: t("Made no difference", "No hizo diferencia") };

export default function Patterns({ entries }: { entries: Entry[] }) {
  const [ps, setPs] = useState<P[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<P | null>(null);
  const byId = new Map(entries.map((e) => [e.id, e]));

  async function read() {
    setBusy(true); setErr(null);
    try { setPs((await readPatterns(entries)).patterns); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  if (entries.length < NEED) return (
    <main className="page patterns">
      <h1>{t("Patterns", "Patrones")}</h1>
      <div className="empty">
        <p>{t("Ask me again in a few weeks.", "Pregúntame otra vez en unas semanas.")}</p>
        <p className="fine">{t(`${entries.length} of ${NEED} entries so far. Patterns need a record to stand on.`, `${entries.length} de ${NEED} entradas hasta ahora. Los patrones necesitan un registro en qué apoyarse.`)}</p>
      </div>
    </main>
  );

  if (open) return (
    <main className="page patterns">
      <button className="link back" onClick={() => setOpen(null)}>‹ {t("All patterns", "Todos los patrones")}</button>
      <p className={"plant " + open.status}>{PLANT[open.plant]}</p>
      <p className="status">{STATUS[open.status]} · {open.count} {t("entries", "entradas")}</p>
      <h1>{open.title}</h1>
      <p className="reading">{open.reading}</p>
      {open.archetype && MAJORS[open.archetype.card] && (
        <div className="archetype">
          <img className="tarot-img" src={`/tarot/${String(open.archetype.card).padStart(2, "0")}.webp`} width={400} height={712}
            alt={`${MAJORS[open.archetype.card].roman} ${cardName(open.archetype.card, ui)}, Tarot de Marseille, Conver 1760`} />
          <div>
            <p className="tarot-title">{cardName(open.archetype.card, ui)}</p>
            <p className="tarot-line">{open.archetype.line}</p>
            <p className="tarot-credit">Conver 1760, {t("restored by", "restaurado por")} Tarot World Project · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></p>
          </div>
        </div>
      )}
      <p className="question">{open.question}</p>
      <details><summary>{t("Show me the entries ›", "Enséñame las entradas ›")}</summary>
        <ul className="evidence">
          {open.evidence.map((id) => byId.get(id)).filter(Boolean).map((e) => <li key={e!.id}><b>{new Date(e!.created_at).toLocaleDateString(locale)}</b> {e!.text}</li>)}
          {open.counter.map((id) => byId.get(id)).filter(Boolean).map((e) => <li key={e!.id} className="counter"><b>{new Date(e!.created_at).toLocaleDateString(locale)} · {t("didn't fit", "no encajó")}</b> {e!.text}</li>)}
        </ul>
      </details>
    </main>
  );

  return (
    <main className="page patterns">
      <h1>{t("Patterns", "Patrones")}</h1>
      {!ps && !busy && <button className="btn" onClick={read}>{t("Read my patterns", "Lee mis patrones")}</button>}
      {busy && <p className="sub">{t(`Diane is going through ${entries.length} entries…`, `Diane está revisando ${entries.length} entradas…`)}</p>}
      {err && <div className="empty"><p>{t("Give me a minute.", "Dame un minuto.")}</p><p className="fine">{err}</p></div>}
      {ps && ps.length === 0 && <p className="sub">{t("Nothing I'd stand behind yet. Keep going.", "Todavía nada que pueda sostener. Sigue.")}</p>}
      {ps && (
        <div className="cards">
          {ps.map((p) => (
            <button key={p.title} className={"card " + p.status} onClick={() => setOpen(p)}>
              <span className={"plant " + p.status}>{PLANT[p.plant]}</span>
              <span className="t">{p.title}</span>
              <span className="c">{STATUS[p.status]} · {p.count}{p.archetype && MAJORS[p.archetype.card] ? ` · ${MAJORS[p.archetype.card].roman || "0"}` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
