import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadImage } from "../lib/pictures";
import { t } from "../lib/i18n";

type Box = { x: number; y: number; w: number; h: number }; // shares of the photo
const MIN = 0.06, EDGES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Choose the part of a page to be read. What's left outside never leaves the phone, and isn't kept.
export default function Crop({ file, at, of, onDone, onSkip, onCancel }: { file: File; at: number; of: number; onDone: (f: File) => void; onSkip: () => void; onCancel: () => void }) {
  const [im, setIm] = useState<HTMLImageElement | null>(null);
  const [bad, setBad] = useState(false);
  const [box, setBox] = useState<Box>({ x: 0.04, y: 0.04, w: 0.92, h: 0.92 });
  const [room, setRoom] = useState({ w: innerWidth, h: innerHeight });
  const frame = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDivElement>(null);
  const held = useRef<{ part: string; x: number; y: number; from: Box; id: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file); let live = true;
    loadImage(url).then((x) => live && setIm(x)).catch(() => live && setBad(true));
    return () => { live = false; URL.revokeObjectURL(url); };
  }, [file]);
  useEffect(() => {
    dialog.current?.focus();
    const size = () => setRoom({ w: innerWidth, h: innerHeight }), key = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    addEventListener("resize", size); addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden"; // the page behind holds still
    return () => { removeEventListener("resize", size); removeEventListener("keydown", key); document.documentElement.style.overflow = ""; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function down(ev: React.PointerEvent) {
    const part = (ev.target as HTMLElement).dataset.part; if (!part || held.current) return;
    ev.preventDefault(); frame.current!.setPointerCapture(ev.pointerId);
    held.current = { part, x: ev.clientX, y: ev.clientY, from: box, id: ev.pointerId };
  }
  function drag(ev: React.PointerEvent) {
    const h = held.current; if (!h || h.id !== ev.pointerId) return;
    const b = frame.current!.getBoundingClientRect(), dx = (ev.clientX - h.x) / b.width, dy = (ev.clientY - h.y) / b.height, f = h.from;
    if (h.part === "all") return setBox({ ...f, x: clamp(f.x + dx, 0, 1 - f.w), y: clamp(f.y + dy, 0, 1 - f.h) });
    let l = f.x, u = f.y, r = f.x + f.w, d = f.y + f.h;
    if (h.part.includes("w")) l = clamp(l + dx, 0, r - MIN);
    if (h.part.includes("e")) r = clamp(r + dx, l + MIN, 1);
    if (h.part.includes("n")) u = clamp(u + dy, 0, d - MIN);
    if (h.part.includes("s")) d = clamp(d + dy, u + MIN, 1);
    setBox({ x: l, y: u, w: r - l, h: d - u });
  }
  const up = (ev: React.PointerEvent) => { if (held.current?.id === ev.pointerId) held.current = null; };

  function cut(b: Box) {
    if (!im) return;
    const sw = b.w * im.naturalWidth, sh = b.h * im.naturalHeight, k = Math.min(1, 2200 / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    c.getContext("2d")!.drawImage(im, b.x * im.naturalWidth, b.y * im.naturalHeight, sw, sh, 0, 0, c.width, c.height);
    c.toBlob((x) => (x ? onDone(new File([x], "page.jpg", { type: "image/jpeg" })) : setBad(true)), "image/jpeg", 0.92);
  }
  const k = im ? Math.min((room.w - 44) / im.naturalWidth, (room.h - 250) / im.naturalHeight) : 0, pc = (v: number) => v * 100 + "%";
  return createPortal(
    <div className="crop" role="dialog" aria-modal="true" aria-label={t("Choose what to read", "Elige qué leer")} tabIndex={-1} ref={dialog}>
      <div className="crop-top"><button className="link" onClick={onCancel}>{t("Cancel", "Cancelar")}</button>{of > 1 && <span className="lab">{t(`Page ${at} of ${of}`, `Página ${at} de ${of}`)}</span>}</div>
      <p className="sub">{bad ? t("I can't open that photo.", "No puedo abrir esa foto.") : t("Frame what you want me to read. The rest stays with you.", "Encuadra lo que quieras que lea. Lo demás se queda contigo.")}</p>
      <div className="crop-room">
        {im && !bad && (
          <div ref={frame} className="crop-photo" style={{ width: im.naturalWidth * k, height: im.naturalHeight * k }} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
            <img src={im.src} alt="" draggable={false} />
            <div className="crop-box" data-part="all" style={{ left: pc(box.x), top: pc(box.y), width: pc(box.w), height: pc(box.h) }}>{EDGES.map((e) => <span key={e} data-part={e} className={"grip " + e} />)}</div>
          </div>
        )}
      </div>
      <div className="row">
        {of > 1 && <button className="link" onClick={onSkip}>{t("Skip this page", "Saltar esta página")}</button>}
        {!bad && <button className="link" onClick={() => cut({ x: 0, y: 0, w: 1, h: 1 })} disabled={!im}>{t("The whole page", "Toda la página")}</button>}
        {!bad && <button className="btn" onClick={() => cut(box)} disabled={!im}>{of > at ? t("Next page", "Siguiente") : t("Read this", "Leer esto")}</button>}
      </div>
    </div>, document.body);
}
