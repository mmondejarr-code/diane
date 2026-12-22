import { useEffect, useRef, useState } from "react";
import { Pic } from "../components/Photos";
import { deleteCollage, deletePicture, drawCollage, PAPERS, saveCollage, useShelf, type Collage, type Picture, type Placed } from "../lib/pictures";
import { locale, t, ui } from "../lib/i18n";

const paper = (k: string) => PAPERS[k] ?? PAPERS.cream;
function Page({ c, pictures }: { c: Collage; pictures: Picture[] }) {
  return <>{c.items.map((i) => { const p = pictures.find((x) => x.id === i.id); return p && <span key={i.key} className="placed" style={{ left: i.x * 100 + "%", top: i.y * 100 + "%", width: i.w * 100 + "%", rotate: i.r + "deg" }}><Pic p={p} /></span>; })}</>;
}

// The sticker box, and the collages made from it.
export default function Stickers() {
  const shelf = useShelf();
  const [tidy, setTidy] = useState(false);
  if (!shelf) return <main className="page"><a className="link back" href="#entries">‹ {t("Entries", "Entradas")}</a><p className="sub">{t("I can't reach your stickers right now.", "Ahorita no alcanzo tus stickers.")}</p></main>;
  const stickers = shelf.pictures.filter((p) => p.kind === "sticker");
  async function remove(p: Picture) {
    if (!confirm(t("Delete this sticker? It comes off any collage it's in.", "¿Borrar este sticker? También se quita de los collages donde esté."))) return;
    try { await deletePicture(p); } catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }
  return (
    <main className="page stickers">
      <a className="link back" href="#entries">‹ {t("Entries", "Entradas")}</a>
      <h1>{t("Stickers", "Stickers")}</h1>
      {stickers.length === 0 ? (
        <div className="empty"><p>{t("The box is empty.", "La caja está vacía.")}</p><p className="fine">{t("Open an entry, add a photo, and tap what you want to keep from it.", "Abre una entrada, agrega una foto y toca lo que quieras quedarte de ella.")}</p></div>
      ) : <>
        <p className="sub">{t("Pieces of days, ready to be glued.", "Pedazos de días, listos para pegar.")}</p>
        <a className="btn wide" href={"#collage/" + crypto.randomUUID()}>{t("New collage", "Nuevo collage")}</a>
        {shelf.collages.length > 0 && <>
          <p className="lab plab">{t("Collages", "Collages")}</p>
          <div className="collage-grid">{shelf.collages.map((c) => <a key={c.id} className="board small" style={{ background: paper(c.paper).bg }} href={"#collage/" + c.id} aria-label={t("Collage from ", "Collage del ") + new Date(c.created_at).toLocaleDateString(locale, { month: "long", day: "numeric" })}><Page c={c} pictures={shelf.pictures} /></a>)}</div>
        </>}
        <div className="box-head"><p className="lab plab">{t("The box", "La caja")}</p><button className="link" aria-pressed={tidy} onClick={() => setTidy(!tidy)}>{tidy ? t("Done", "Listo") : t("Tidy up", "Ordenar")}</button></div>
        <div className="box">{stickers.map((p) => tidy ? <button key={p.id} className="tidy" onClick={() => remove(p)} aria-label={t("Delete this sticker", "Borrar este sticker")}><Pic p={p} /><span aria-hidden>×</span></button>
          : p.entry_id ? <a key={p.id} href={"#entry/" + p.entry_id} aria-label={t("The entry this came from", "La entrada de donde salió")}><Pic p={p} /></a> : <span key={p.id}><Pic p={p} /></span>)}</div>
      </>}
    </main>
  );
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
// A page to glue stickers on: drag to move, two fingers to turn and resize, or the buttons. It saves itself.
export function CollageEditor({ id }: { id: string }) {
  const shelf = useShelf();
  const [c, setC] = useState<Collage | null>(() => shelf?.collages.find((x) => x.id === id) ?? (shelf ? { id, created_at: new Date().toISOString(), paper: "cream", items: [] } : null));
  useEffect(() => { if (shelf && !c) setC(shelf.collages.find((x) => x.id === id) ?? { id, created_at: new Date().toISOString(), paper: "cream", items: [] }); }, [shelf]); // eslint-disable-line react-hooks/exhaustive-deps
  const [on, setOn] = useState<string | null>(null);
  const [state, setState] = useState<"" | "saving" | "saved" | "failed">("");
  const board = useRef<HTMLDivElement>(null);
  const latest = useRef(c); latest.current = c;
  const dirty = useRef(false), timer = useRef(0);

  async function flush() {
    clearTimeout(timer.current);
    if (!dirty.current || !latest.current) return;
    dirty.current = false; setState("saving");
    try { await saveCollage(latest.current); setState("saved"); } catch (e) { console.error(e); dirty.current = true; setState("failed"); }
  }
  const edit = (f: (c: Collage) => Collage) => { setC((x) => x && f(x)); dirty.current = true; setState(""); clearTimeout(timer.current); timer.current = window.setTimeout(flush, 900); };
  useEffect(() => () => { flush(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (key: string, f: (i: Placed) => Placed) => edit((x) => ({ ...x, items: x.items.map((i) => (i.key === key ? f(i) : i)) }));

  // Fingers on the page. The first one picks a sticker; a second one, anywhere, turns and resizes it.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const held = useRef<{ key: string; start: Placed; from: { x: number; y: number; d: number; a: number } } | null>(null);
  const grip = () => { const [p, q] = [...fingers.current.values()]; return q ? { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.hypot(q.x - p.x, q.y - p.y), a: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI } : { x: p.x, y: p.y, d: 0, a: 0 }; };
  const hold = (key: string) => { const i = latest.current?.items.find((x) => x.key === key); held.current = i ? { key, start: i, from: grip() } : null; };
  function down(ev: React.PointerEvent) {
    const key = (ev.target as Element).closest<HTMLElement>("[data-key]")?.dataset.key ?? null;
    if (fingers.current.size >= 2) return;
    board.current!.setPointerCapture(ev.pointerId);
    fingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (fingers.current.size === 1) { setOn(key); if (key) hold(key); else held.current = null; }
    else { const k = held.current?.key ?? on; if (k) hold(k); }
  }
  function drag(ev: React.PointerEvent) {
    if (!fingers.current.has(ev.pointerId)) return;
    fingers.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const h = held.current; if (!h) return;
    const b = board.current!.getBoundingClientRect(), now = grip(), two = fingers.current.size === 2 && h.from.d > 0;
    move(h.key, (i) => ({ ...i, x: clamp(h.start.x + (now.x - h.from.x) / b.width, 0, 1), y: clamp(h.start.y + (now.y - h.from.y) / b.height, 0, 1),
      w: two ? clamp(h.start.w * (now.d / h.from.d), 0.08, 1.4) : i.w, r: two ? h.start.r + now.a - h.from.a : i.r }));
  }
  function up(ev: React.PointerEvent) { if (!fingers.current.delete(ev.pointerId)) return; if (fingers.current.size && held.current) hold(held.current.key); else held.current = null; }

  if (!shelf || !c) return <main className="page"><a className="link back" href="#stickers">‹ {t("Stickers", "Stickers")}</a><p className="sub">{t("One moment…", "Un momento…")}</p></main>;
  const stickers = shelf.pictures.filter((p) => p.kind === "sticker");
  function place(p: Picture) {
    if (c!.items.length >= 60) return;
    const key = crypto.randomUUID(), n = c!.items.length;
    edit((x) => ({ ...x, items: [...x.items, { key, id: p.id, x: 0.5 + ((n % 5) - 2) * 0.06, y: 0.5 + ((n % 3) - 1) * 0.07, w: clamp(p.w > p.h ? 0.42 : (0.42 * p.w) / p.h, 0.14, 0.6), r: [-6, 4, -2, 8, 0][n % 5] }] }));
    setOn(key);
  }
  const front = (key: string) => edit((x) => { const i = x.items.find((y) => y.key === key)!; return { ...x, items: [...x.items.filter((y) => y.key !== key), i] }; });
  async function share() {
    try {
      const file = await drawCollage(c!, shelf!.pictures);
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e: any) { if (e?.name === "AbortError") return; } }
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
    } catch (e) { console.error(e); alert(t("That didn't work. Try again.", "No se pudo. Inténtalo otra vez.")); }
  }
  async function remove() {
    if (!confirm(t("Delete this collage? The stickers stay in the box.", "¿Borrar este collage? Los stickers se quedan en la caja."))) return;
    clearTimeout(timer.current); dirty.current = false;
    try { await deleteCollage(id); location.hash = "stickers"; } catch { alert(t("It didn't delete. Try again.", "No se borró, inténtalo otra vez.")); }
  }
  return (
    <main className="page collage">
      <div className="box-head"><a className="link back" href="#stickers">‹ {t("Stickers", "Stickers")}</a>
        <span className="fine" role="status">{state === "saving" ? t("Saving…", "Guardando…") : state === "saved" ? t("Saved", "Guardado") : state === "failed" ? <button className="inline" onClick={flush}>{t("Didn't save. Try again", "No se guardó. Reintentar")}</button> : ""}</span></div>
      <div ref={board} className="board" style={{ background: paper(c.paper).bg }} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}>
        {c.items.length === 0 && <p className="board-hint" style={{ color: c.paper === "cream" || c.paper === "sage" ? "#2B201A" : "#F6E7D6" }}>{t("Tap a sticker below to glue it here.", "Toca un sticker de abajo para pegarlo aquí.")}</p>}
        {c.items.map((i) => { const p = shelf.pictures.find((x) => x.id === i.id); return p && <span key={i.key} data-key={i.key} className={"placed" + (on === i.key ? " on" : "")} style={{ left: i.x * 100 + "%", top: i.y * 100 + "%", width: i.w * 100 + "%", rotate: i.r + "deg" }}><Pic p={p} /></span>; })}
      </div>
      <div className="tools" role="group" aria-label={t("The chosen sticker", "El sticker elegido")}>
        {([["−", t("Smaller", "Más chico"), (k: string) => move(k, (i) => ({ ...i, w: clamp(i.w * 0.88, 0.08, 1.4) }))], ["+", t("Bigger", "Más grande"), (k: string) => move(k, (i) => ({ ...i, w: clamp(i.w * 1.14, 0.08, 1.4) }))],
          ["↺", t("Turn left", "Girar a la izquierda"), (k: string) => move(k, (i) => ({ ...i, r: i.r - 10 }))], ["↻", t("Turn right", "Girar a la derecha"), (k: string) => move(k, (i) => ({ ...i, r: i.r + 10 }))],
          ["↑", t("Bring to the front", "Traer al frente"), front], ["×", t("Take it off", "Quitarlo"), (k: string) => { edit((x) => ({ ...x, items: x.items.filter((i) => i.key !== k) })); setOn(null); }]] as [string, string, (k: string) => void][])
          .map(([icon, label, run]) => <button key={icon} aria-label={label} disabled={!on} onClick={() => on && run(on)}>{icon}</button>)}
      </div>
      <div className="tray">{stickers.map((p) => <button key={p.id} onClick={() => place(p)} aria-label={t("Glue this sticker", "Pegar este sticker")}><Pic p={p} /></button>)}</div>
      <div className="papers" role="group" aria-label={t("Paper", "Papel")}>{Object.entries(PAPERS).map(([k, x]) => <button key={k} className={c.paper === k ? "on" : ""} style={{ background: x.bg }} aria-pressed={c.paper === k} aria-label={ui === "es" ? x.es : x.en} onClick={() => edit((y) => ({ ...y, paper: k }))} />)}</div>
      {c.items.length > 0 && <button className="btn wide" onClick={share}>{t("Save or send it", "Guardarlo o mandarlo")}</button>}
      {shelf.collages.some((x) => x.id === id) && <button className="link danger delete" onClick={remove}>{t("Delete this collage", "Borrar este collage")}</button>}
    </main>
  );
}
