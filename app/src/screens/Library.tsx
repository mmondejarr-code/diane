import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import { addBook, deleteSource, isAdmin, listSources, type License, type Source } from "../lib/library";

const LICENSE: Record<License, string> = { public_domain: t("Public domain", "Dominio público"), licensed: t("Licensed", "Con licencia"), own_notes: t("My own notes", "Mis propias notas") };

// Admin only. Each book goes in with its license record: the register is the proof if anyone asks.
export default function Library() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [license, setLicense] = useState<License>("public_domain");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { isAdmin().then((ok) => { setAllowed(ok); if (ok) listSources().then(setSources).catch((e) => setErr(e.message)); }); }, []);

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget, f = new FormData(form);
    const pasted = String(f.get("pasted") ?? "").trim();
    if (!file && !pasted) return setErr(t("Choose a PDF or text file, or paste the text.", "Elige un PDF o archivo de texto, o pega el texto."));
    setErr(null);
    try {
      const s = await addBook(file, pasted, {
        title: String(f.get("title")).trim(), author: String(f.get("author") ?? "").trim(), edition: String(f.get("edition") ?? "").trim(),
        origin: String(f.get("origin") ?? "").trim(), license, license_holder: String(f.get("holder") ?? "").trim(), terms: String(f.get("terms") ?? "").trim(),
      }, setProgress);
      setSources((xs) => [s, ...xs]); form.reset(); setFile(null); setLicense("public_domain");
    } catch (e: any) { setErr(e.message); }
    setProgress(null);
  }

  async function remove(s: Source) {
    if (!confirm(t(`Remove "${s.title}" and its ${s.passages} passages from the library?`, `¿Quitar "${s.title}" y sus ${s.passages} pasajes de la biblioteca?`))) return;
    await deleteSource(s.id); setSources((xs) => xs.filter((x) => x.id !== s.id));
  }

  if (allowed === null) return <main className="page"><p className="sub">{t("One moment…", "Un momento…")}</p></main>;
  if (!allowed) return <main className="page"><a className="link back" href="#you">‹ {t("Settings", "Ajustes")}</a><h1>{t("Library", "Biblioteca")}</h1><p className="sub">{t("Only an admin can open the library.", "Solo un admin puede abrir la biblioteca.")}</p></main>;

  return (
    <main className="page library">
      <a className="link back" href="#you">‹ {t("Settings", "Ajustes")}</a>
      <h1>{t("Library", "Biblioteca")}</h1>
      <p className="sub">{t("Diane draws on these when she replies, and names the book when she does. Only admins see this page.", "Diane se apoya en estos libros cuando responde, y dice de cuál viene. Solo los admins ven esta página.")}</p>

      <form className="birth" onSubmit={submit}>
        <h3>{t("Add a book", "Agregar un libro")}</h3>
        <label>{t("PDF or text file", "PDF o archivo de texto")}<input type="file" accept="application/pdf,.pdf,.txt,.md,text/plain" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <label>{t("Or paste the text", "O pega el texto")}<textarea name="pasted" rows={3} placeholder={t("Notes, a chapter, a translation…", "Notas, un capítulo, una traducción…")} /></label>
        <label>{t("Title", "Título")}<input name="title" required /></label>
        <label>{t("Author", "Autor")}<input name="author" /></label>
        <label>{t("Edition or year", "Edición o año")}<input name="edition" placeholder={t("e.g. 1902, Longmans", "p. ej. 1902, Longmans")} /></label>
        <label>{t("Where this copy came from", "De dónde salió esta copia")}<input name="origin" placeholder={t("e.g. Project Gutenberg, the publisher", "p. ej. Project Gutenberg, la editorial")} /></label>
        <label>{t("License", "Licencia")}
          <select value={license} onChange={(e) => setLicense(e.target.value as License)}>
            {Object.entries(LICENSE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {license === "licensed" && <>
          <label>{t("Who holds the license", "Quién tiene la licencia")}<input name="holder" required /></label>
          <label>{t("Terms, and where the signed agreement is kept", "Términos, y dónde está guardado el acuerdo firmado")}<textarea name="terms" rows={3} required /></label>
        </>}
        {license === "public_domain" && <p className="fine">{t("Public domain means the text and this translation. A modern translation of an old book is usually still copyrighted.", "Dominio público significa el texto y también esta traducción. Una traducción moderna de un libro antiguo casi siempre sigue protegida.")}</p>}
        {license === "own_notes" && <p className="fine">{t("Your own notes and summaries. Ideas are free to use; another author's exact wording is not.", "Tus propias notas y resúmenes. Las ideas se pueden usar libremente; las palabras exactas de otro autor, no.")}</p>}
        <label className="check"><input type="checkbox" required /> {t("I have the right to use this text in Diane.", "Tengo derecho a usar este texto en Diane.")}</label>
        {err && <p className="err">{err}</p>}
        {progress ? <p className="listening">{progress}</p> : <button className="btn">{t("Add to the library", "Agregar a la biblioteca")}</button>}
        <p className="fine">{t("The PDF is read on this device. Only its text goes into the library.", "El PDF se lee en este dispositivo. Solo su texto entra a la biblioteca.")}</p>
      </form>

      <h3 className="shelf-h">{t("On the shelf", "En el estante")} · {sources.length}</h3>
      {sources.length === 0 && <p className="sub">{t("Nothing yet.", "Nada todavía.")}</p>}
      <ul className="settings">
        {sources.map((s) => (
          <li key={s.id}>
            <span className="book"><i>{s.title}</i>{s.author ? `, ${s.author}` : ""}{s.edition ? ` (${s.edition})` : ""}</span>
            <span className="fine">{LICENSE[s.license]}{s.license_holder ? ` · ${s.license_holder}` : ""} · {s.passages} {t("passages", "pasajes")}{s.origin ? ` · ${t("from", "de")} ${s.origin}` : ""}</span>
            <button className="link danger" onClick={() => remove(s)}>{t("Remove", "Quitar")}</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
