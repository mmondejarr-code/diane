import { useEffect, useState } from "react";
import { addBook, deleteSource, isAdmin, listSources, type License, type Source } from "../lib/library";

const LICENSE: Record<License, string> = { public_domain: "Public domain", licensed: "Licensed", own_notes: "My own notes" };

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
    if (!file && !pasted) return setErr("Choose a PDF or text file, or paste the text.");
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
    if (!confirm(`Remove "${s.title}" and its ${s.passages} passages from the library?`)) return;
    await deleteSource(s.id); setSources((xs) => xs.filter((x) => x.id !== s.id));
  }

  if (allowed === null) return <main className="page"><p className="sub">One moment…</p></main>;
  if (!allowed) return <main className="page"><a className="link back" href="#you">‹ Settings</a><h1>Library</h1><p className="sub">Only an admin can open the library.</p></main>;

  return (
    <main className="page library">
      <a className="link back" href="#you">‹ Settings</a>
      <h1>Library</h1>
      <p className="sub">Diane draws on these when she replies, and names the book when she does. Only admins see this page.</p>

      <form className="birth" onSubmit={submit}>
        <h3>Add a book</h3>
        <label>PDF or text file<input type="file" accept="application/pdf,.pdf,.txt,.md,text/plain" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <label>Or paste the text<textarea name="pasted" rows={3} placeholder="Notes, a chapter, a translation…" /></label>
        <label>Title<input name="title" required /></label>
        <label>Author<input name="author" /></label>
        <label>Edition or year<input name="edition" placeholder="e.g. 1902, Longmans" /></label>
        <label>Where this copy came from<input name="origin" placeholder="e.g. Project Gutenberg, the publisher" /></label>
        <label>License
          <select value={license} onChange={(e) => setLicense(e.target.value as License)}>
            {Object.entries(LICENSE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {license === "licensed" && <>
          <label>Who holds the license<input name="holder" required /></label>
          <label>Terms, and where the signed agreement is kept<textarea name="terms" rows={3} required /></label>
        </>}
        {license === "public_domain" && <p className="fine">Public domain means the text and this translation. A modern translation of an old book is usually still copyrighted.</p>}
        {license === "own_notes" && <p className="fine">Your own notes and summaries. Ideas are free to use; another author's exact wording is not.</p>}
        <label className="check"><input type="checkbox" required /> I have the right to use this text in Diane.</label>
        {err && <p className="err">{err}</p>}
        {progress ? <p className="listening">{progress}</p> : <button className="btn">Add to the library</button>}
        <p className="fine">The PDF is read on this device. Only its text goes into the library.</p>
      </form>

      <h3 className="shelf-h">On the shelf · {sources.length}</h3>
      {sources.length === 0 && <p className="sub">Nothing yet.</p>}
      <ul className="settings">
        {sources.map((s) => (
          <li key={s.id}>
            <span className="book"><i>{s.title}</i>{s.author ? `, ${s.author}` : ""}{s.edition ? ` (${s.edition})` : ""}</span>
            <span className="fine">{LICENSE[s.license]}{s.license_holder ? ` · ${s.license_holder}` : ""} · {s.passages} passages{s.origin ? ` · from ${s.origin}` : ""}</span>
            <button className="link danger" onClick={() => remove(s)}>Remove</button>
          </li>
        ))}
      </ul>
    </main>
  );
}
