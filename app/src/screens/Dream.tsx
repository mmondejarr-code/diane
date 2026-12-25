import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";
import type { Patch } from "../lib/compose";
import { practice } from "../lib/lucid";
import { t } from "../lib/i18n";

export default function Dream({ profile, entries, onSaved, onPatch, onDeleted }: { profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void; onPatch: Patch; onDeleted: (id: string) => void }) {
  const on = practice(), week = on ? Math.floor((Date.now() - +new Date(on.since)) / (7 * 864e5)) + 1 : 0;
  return (
    <main className="page dream">
      <Capture kind="dream" profile={profile} entries={entries} onPatch={onPatch} onSaved={onSaved} onDeleted={onDeleted} dark head={<>
        <h1>{t("Before it fades.", "Antes de que se borre.")}</h1>
      </>} />
      <a className="lucid-card" href="#lucid">
        <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden><path d="M4 26Q24 8 44 26Q24 42 4 26Z" /><circle cx="24" cy="25.500" r="7" /><path d="M27 21a5 5 0 1 0 1.500 7 6 6 0 0 1-1.500-7Z" className="crescent" /></svg>
        <span><b>{on ? t(`Awake in the dream, week ${week}`, `Despertar en el sueño, semana ${week}`) : t("Awake in the dream", "Despertar en el sueño")}</b><small>{on ? t("Today's practice ›", "La práctica de hoy ›") : t("A lucid dreaming practice, if you want one ›", "Una práctica de sueños lúcidos, si quieres ›")}</small></span>
      </a>
    </main>
  );
}
