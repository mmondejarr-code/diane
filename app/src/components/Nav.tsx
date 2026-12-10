const TABS = [["today", "Today"], ["dream", "Dreams"], ["entries", "Entries"], ["patterns", "Patterns"]] as const;
export default function Nav({ at, dark }: { at: string; dark?: boolean }) {
  return (
    <nav className={"nav" + (dark ? " dark" : "")}>
      {TABS.map(([id, label]) => (
        <a key={id} href={"#" + id} aria-current={at === id ? "page" : undefined}>{label}</a>
      ))}
    </nav>
  );
}
