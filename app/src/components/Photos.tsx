import { useRef, useState } from "react";
import { addPhoto, usePicture, useShelf, type Picture } from "../lib/pictures";
import { t } from "../lib/i18n";

export function Pic({ p, alt = "", className }: { p: Picture; alt?: string; className?: string }) {
  const { url, failed } = usePicture(p);
  return url ? <img src={url} width={p.w} height={p.h} alt={alt} className={className} draggable={false} />
    : <span className={"pic-wait " + (className ?? "")} style={{ aspectRatio: `${p.w} / ${p.h}` }}>{failed ? t("It didn't load", "No cargó") : ""}</span>;
}

// The photos on one entry, and the way to add one.
export default function Photos({ entry }: { entry: string }) {
  const shelf = useShelf(), pick = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  if (!shelf) return null;
  const mine = shelf.pictures.filter((p) => p.kind === "photo" && p.entry_id === entry);
  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setErr(false);
    try { for (const f of [...files].slice(0, 6)) await addPhoto(f, entry); } catch (e) { console.error(e); setErr(true); }
    setBusy(false); if (pick.current) pick.current.value = "";
  }
  return (
    <div className="photos">
      {mine.length > 0 && <div className="photo-row">{mine.map((p) => <a key={p.id} href={"#photo/" + p.id} aria-label={t("Open the photo and cut a sticker", "Abrir la foto y recortar un sticker")}><Pic p={p} /></a>)}</div>}
      <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      <button className="link" onClick={() => pick.current?.click()} disabled={busy}>{busy ? t("Adding…", "Agregando…") : mine.length ? t("Add another photo", "Agregar otra foto") : t("Add a photo", "Agregar una foto")}</button>
      {err && <p className="err" role="alert">{t("That photo didn't save. Try again.", "Esa foto no se guardó, inténtalo otra vez.")}</p>}
    </div>
  );
}
