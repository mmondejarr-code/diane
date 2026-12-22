import Capture from "../components/Capture";
import type { Entry, Profile } from "../lib/db";
import { t } from "../lib/i18n";

export default function Dream({ profile, onSaved }: { profile: Profile | null; onSaved: (e: Entry) => void }) {
  return (
    <main className="dream">
      <div className="lead"><h1>{t("Before it fades,", "Antes de que se borre,")}<br />{t("tell me the dream.", "cuéntame el sueño.")}</h1>
      <p className="sub">{t("Leave the porch light on. Fragments count.", "Deja la luz del porche encendida. Los pedacitos cuentan.")}</p></div>
      <Capture kind="dream" profile={profile} onSaved={onSaved} dark />
    </main>
  );
}
