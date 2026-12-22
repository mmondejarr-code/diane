import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

export default function Dream({ profile, onSaved }: { profile: Profile | null; onSaved: (e: Entry) => void }) {
  return (
    <main className="page dream">
      <Capture kind="dream" profile={profile} onSaved={onSaved} dark head={<>
        <h1>{t("Before it fades.", "Antes de que se borre.")}</h1>
      </>} />
    </main>
  );
}
