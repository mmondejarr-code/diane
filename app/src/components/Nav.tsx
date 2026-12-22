import { t } from "../lib/i18n";

const TABS = [["today", t("Today", "Hoy")], ["dream", t("Dreams", "Sueños")], ["entries", t("Entries", "Entradas")], ["patterns", t("Patterns", "Patrones")]] as const;
export default function Nav({ at, dark }: { at: string; dark?: boolean }) {
  return (
    <nav className={"nav" + (dark ? " dark" : "")}>
      {TABS.map(([id, label]) => (
        <a key={id} href={"#" + id} aria-current={at === id ? "page" : undefined}>{label}</a>
      ))}
    </nav>
  );
}
