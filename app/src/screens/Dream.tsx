import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

export default function Dream({ profile, onSaved }: { profile: Profile | null; onSaved: (e: Entry) => void }) {
  return (
    <main className="page dream">
      <Capture kind="dream" profile={profile} onSaved={onSaved} dark head={<>
        <p className="lab">{t("Dreams", "Sueños")}</p>
        <h1>{t("Before it fades, tell me the dream.", "Antes de que se borre, cuéntame el sueño.")}</h1>
        <p className="sub">{t("Fragments count. So does the weird part.", "Los pedacitos cuentan. La parte rara también.")}</p>
      </>} />
    </main>
  );
}
