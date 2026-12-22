import { useRef, useState } from "react";
import { addPhoto, usePicture, useShelf, type Picture } from "../lib/pictures";
import { t } from "../lib/i18n";

export function Pic({ p, alt = "", className }: { p: Picture; alt?: string; className?: string }) {
  const { url, failed } = usePicture(p);
  return url ? <img src={url} width={p.w} height={p.h} alt={alt} className={className} draggable={false} />
    : <span className={"pic-wait " + (className ?? "")} style={{ aspectRatio: `${p.w} / ${p.h}` }}>{failed ? t("It didn't load", "No cargó") : ""}</span>;
}

// Two little prints, the front one with a moon over the hills, waiting for the real thing.
const Prints = () => (
  <svg viewBox="0 0 132 104" width="116" height="91" aria-hidden>
    <g transform="rotate(-11 52 56)"><rect x="18" y="20" width="62" height="70" rx="3" className="print" /><rect x="23" y="25" width="52" height="48" className="dusk" /></g>
    <g transform="rotate(7 76 52)">
      <rect x="44" y="14" width="64" height="74" rx="3" className="print" /><rect x="49" y="19" width="54" height="51" className="night" />
      <circle cx="87" cy="33" r="7" className="moonlet" /><circle cx="60" cy="29" r="1.1" className="moonlet" /><circle cx="70" cy="37" r=".9" className="moonlet" />
      <path d="M49 58 Q62 44 74 55 T103 51 V70 H49Z" className="hill" />
    </g>
    <circle cx="108" cy="82" r="14" className="plus" /><path d="M108 75.5v13M101.5 82h13" className="plus-line" />
  </svg>
);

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
      <input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      {mine.length > 0 ? (
        <div className="photo-row">
          {mine.map((p) => <a key={p.id} href={"#photo/" + p.id} aria-label={t("Open the photo and cut a sticker", "Abrir la foto y recortar un sticker")}><Pic p={p} /></a>)}
          <button className={"photo-more" + (busy ? " busy" : "")} onClick={() => pick.current?.click()} disabled={busy} aria-label={t("Add another photo", "Agregar otra foto")}><span aria-hidden>+</span></button>
        </div>
      ) : (
        <button className={"prints" + (busy ? " busy" : "")} onClick={() => pick.current?.click()} disabled={busy}><Prints /><span>{busy ? t("Developing…", "Revelando…") : t("Add a photo", "Agregar una foto")}</span></button>
      )}
      {err && <p className="err" role="alert">{t("That photo didn't save. Try again.", "Esa foto no se guardó, inténtalo otra vez.")}</p>}
    </div>
  );
}
