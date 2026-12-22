import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";
import type { Patch } from "../lib/compose";
import { t } from "../lib/i18n";

export default function Dream({ profile, entries, onSaved, onPatch, onDeleted }: { profile: Profile | null; entries: Entry[]; onSaved: (e: Entry) => void; onPatch: Patch; onDeleted: (id: string) => void }) {
  return (
    <main className="page dream">
      <Capture kind="dream" profile={profile} entries={entries} onPatch={onPatch} onSaved={onSaved} onDeleted={onDeleted} dark head={<>
        <h1>{t("Before it fades.", "Antes de que se borre.")}</h1>
      </>} />
    </main>
  );
}
