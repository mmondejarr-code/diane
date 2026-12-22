import { useEffect, useRef, useState } from "react";
import { cutAt, getScissors, join, maskCanvas, print, sticker, type Mask } from "../lib/cutout";
import { addSticker, deletePicture, loadImage, useShelf, urlOf } from "../lib/pictures";
import { t } from "../lib/i18n";

// One photo, large. Tap something in it and it comes away as a sticker.
export default function Photo({ id }: { id: string }) {
  const shelf = useShelf(), p = shelf?.pictures.find((x) => x.id === id);
  const view = useRef<HTMLCanvasElement>(null), photo = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const [masks, setMasks] = useState<Mask[]>([]);
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [made, setMade] = useState(false);

  useEffect(() => {
    if (!p) return;
    let live = true;
    urlOf(p.path).then(loadImage).then((im) => {
      if (!live) return;
      const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")!.drawImage(im, 0, 0);
      photo.current = c; setReady(true);
      getScissors().catch(() => {}); // fetch them while you look
    }).catch(() => live && setSay(t("The photo didn't load. Try again in a moment.", "La foto no cargó. Prueba otra vez en un momento.")));
    return () => { live = false; };
  }, [p?.path]); // eslint-disable-line react-hooks/exhaustive-deps

  // What's chosen stays bright; the rest steps back.
  useEffect(() => {
    const c = view.current, ph = photo.current; if (!c || !ph) return;
    c.width = ph.width; c.height = ph.height;
    const g = c.getContext("2d")!, m = join(masks); g.drawImage(ph, 0, 0);
    if (!m) return;
    g.fillStyle = "rgba(26, 19, 16, .72)"; g.fillRect(0, 0, c.width, c.height);
    const piece = document.createElement("canvas"); piece.width = c.width; piece.height = c.height;
    const q = piece.getContext("2d")!; q.drawImage(maskCanvas(m), 0, 0, c.width, c.height); q.globalCompositeOperation = "source-in"; q.drawImage(ph, 0, 0);
    g.shadowColor = "#FBF6EF"; g.shadowBlur = c.width / 60; g.drawImage(piece, 0, 0);
  }, [masks, ready]);

  async function tap(ev: React.MouseEvent<HTMLCanvasElement>) {
    if (busy || !photo.current) return;
    const b = ev.currentTarget.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width, y = (ev.clientY - b.top) / b.height;
    setBusy(true); setSay(null); setMade(false);
    try {
      await getScissors(); await new Promise((ok) => setTimeout(ok, 30)); // let "cutting" show before the work starts
      const m = await cutAt(photo.current, x, y);
      if (m.a.some((v) => v > 128)) setMasks((ms) => [...ms, m]); else setSay(t("I don't see an edge there. Tap the middle of something.", "Ahí no veo un borde. Toca el centro de algo."));
    } catch (e) { console.error(e); setSay(t("I couldn't get the scissors. Check the connection, or keep the whole photo.", "No pude traer las tijeras. Revisa la conexión, o quédate con la foto entera.")); }
    setBusy(false);
  }
  async function keep(whole: boolean) {
    const m = join(masks); if (!photo.current || busy) return;
    const c = whole ? print(photo.current) : m && sticker(photo.current, m);
    if (!c) return setSay(t("That's too small to hold. Tap something bigger.", "Eso es muy chiquito. Toca algo más grande."));
    setBusy(true); setSay(null);
    try { await addSticker(c, p?.entry_id ?? null); setMasks([]); setMade(true); }
    catch (e) { console.error(e); setSay(t("The sticker didn't save. Try again.", "El sticker no se guardó, inténtalo otra vez.")); }
    setBusy(false);
  }
  async function remove() {
    if (!p || !confirm(t("Delete this photo? Stickers you cut from it stay.", "¿Borrar esta foto? Los stickers que sacaste de ella se quedan."))) return;
    try { const back = p.entry_id; await deletePicture(p); location.hash = back ? "entry/" + back : "stickers"; } catch { setSay(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }

  const back = <a className="link back" href={p?.entry_id ? "#entry/" + p.entry_id : "#stickers"}>‹ {p?.entry_id ? t("Entry", "Entrada") : t("Stickers", "Stickers")}</a>;
  if (!p) return <main className="page">{back}<p className="sub">{shelf ? t("That photo isn't here anymore.", "Esa foto ya no está.") : t("One moment…", "Un momento…")}</p></main>;
  return (
    <main className="page photo">
      {back}
      <p className="sub" role="status">{busy ? t("Cutting…", "Recortando…") : made ? t("It's in your sticker box.", "Ya está en tu caja de stickers.") : masks.length ? t("Tap again to add more, or keep it.", "Toca otra vez para agregar más, o quédatelo.") : t("Tap what you want to keep.", "Toca lo que quieras quedarte.")}</p>
      <canvas ref={view} className={busy ? "cutting" : ""} style={{ aspectRatio: `${p.w} / ${p.h}` }} onClick={tap} role="img" aria-label={t("Your photo. Tap something to cut it out.", "Tu foto. Toca algo para recortarlo.")} />
      {say && <p className="err" role="alert">{say}</p>}
      <div className="row">
        {masks.length > 0 ? <>
          <button className="link" onClick={() => setMasks((ms) => ms.slice(0, -1))} disabled={busy}>{t("Undo", "Deshacer")}</button>
          <button className="btn" onClick={() => keep(false)} disabled={busy}>{t("Make it a sticker", "Hacerlo sticker")}</button>
        </> : <button className="link" onClick={() => keep(true)} disabled={busy || !ready}>{t("Keep the whole photo as a sticker", "Usar la foto entera como sticker")}</button>}
      </div>
      <div className="row foot"><a className="link" href="#stickers">{t("Sticker box ›", "Caja de stickers ›")}</a><button className="link danger" onClick={remove}>{t("Delete photo", "Borrar foto")}</button></div>
      <p className="fine">{t("The cutting happens on this phone, and the photos on your entries are never sent to Diane.", "El recorte se hace en este teléfono, y las fotos de tus entradas nunca se le mandan a Diane.")}</p>
    </main>
  );
}
