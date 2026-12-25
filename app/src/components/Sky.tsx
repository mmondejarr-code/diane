import { useEffect, useRef } from "react";
import { nextIngress, skyAt, SIGNS } from "../lib/sky";
import { FIGURES } from "../lib/figures";
import { locale, phase, sign, t } from "../lib/i18n";

const GLYPH = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];

// Points along each of the figure's paths, every 2.3 px, so the outline is drawn in small stars.
function figurePoints(name: string) {
  const f = FIGURES[name];
  if (!f) return { dots: [] as number[][], stars: [] as [number, number][] };
  const [ox, oy] = f.off ?? [0, 0];
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  svg.style.cssText = "position:absolute;width:0;height:0;visibility:hidden";
  document.body.appendChild(svg);
  const dots: number[][] = [];
  for (const d of f.paths) {
    const p = document.createElementNS(ns, "path");
    p.setAttribute("d", d); svg.appendChild(p);
    const L = p.getTotalLength();
    for (let s = 0; s <= L; s += 2.3) { const q = p.getPointAtLength(s); dots.push([q.x + ox, q.y + oy, Math.random() * 6.28, 0.5 + Math.random()]); }
  }
  svg.remove();
  return { dots, stars: f.stars };
}

// The night above the page: slowly turning stars, the moon as it is tonight, and the figure of the sign it's in.
// The paper sheet below sits on top of it. data-sheet on <html> says where the sheet is; when it rises, the moon shrinks into the corner.
export default function Sky({ initial }: { initial?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const s = skyAt(new Date());
  const gi = SIGNS.indexOf(s.moonSign);
  const tonight = useRef(s); tonight.current = s; // the drawing loop follows the sky as the hours pass

  useEffect(() => {
    const cv = ref.current!, g = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;padding-top:env(safe-area-inset-top);visibility:hidden";
    document.body.appendChild(probe);
    const safe = parseFloat(getComputedStyle(probe).paddingTop) || 0;
    probe.remove();

    let W = 0, H = 0;
    const size = () => {
      if (W === innerWidth) return; // the keyboard or the address bar moved, not the sky
      W = innerWidth; H = safe + 420;
      const r = Math.min(devicePixelRatio || 1, 2);
      cv.width = W * r; cv.height = H * r; cv.style.width = W + "px"; cv.style.height = H + "px";
      g.setTransform(r, 0, 0, r, 0, 0);
    };
    size(); addEventListener("resize", size);

    let seed = 9; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const stars = Array.from({ length: 260 }, () => ({ x: R() * 900 - 250, y: R() * 800 - 200, r: R() < 0.92 ? 0.5 + R() * 0.7 : 1.4 + R() * 0.5, a: 0.3 + R() * 0.6, tw: R() * 6.28, sp: 0.6 + R() * 1.6 }));
    let drawn = s.moonSign, fig = figurePoints(drawn);

    const moon = (cx: number, cy: number, r: number) => {
      const now = tonight.current, elong = now.moonPhase * Math.PI / 180, waxing = now.moonPhase < 180, illum = now.illumination;
      const dark = "#3A2C24", lit = "#F2D9B8", kx = Math.abs(Math.cos(elong)) * r;
      g.fillStyle = dark; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.fillStyle = lit; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !waxing); g.closePath(); g.fill();
      g.fillStyle = illum > 0.5 ? lit : dark; g.beginPath(); g.ellipse(cx, cy, kx, r, 0, 0, 7); g.fill();
      g.strokeStyle = "rgba(242,217,184,.4)"; g.lineWidth = 0.8; g.beginPath(); g.arc(cx, cy, r + 8, 0, 7); g.stroke();
    };

    let k = initial === "low" ? 0 : 1, raf = 0, t0 = performance.now(), clock = 0, last = t0, n = 0, drawnOnce = false;
    const frame = (now: number) => {
      // Full speed for the first minute, then slower and at a third of the frames, to spare the battery.
      const calm = now - t0 > 60e3;
      raf = requestAnimationFrame(frame);
      const sheet = document.documentElement.dataset.sheet ?? "low";
      const up = sheet !== "low" || document.documentElement.hasAttribute("data-lift");
      // On Today and Dreams the page also climbs when you scroll: the moon makes room at the same pace, and comes back down with it.
      const goal = up ? 1 : Math.min(1, Math.max(0, scrollY / 190)), moving = Math.abs(goal - k) > 0.002;
      // Covered by the page, nobody is looking; holding still, once a second is plenty. A moving moon always gets every frame.
      if (!moving && drawnOnce && (scrollY > safe + 330 || (still.matches && now - last < 1000) || (calm && n++ % 3))) return;
      drawnOnce = true;
      const dt = Math.min(now - last, 100); last = now;
      if (!still.matches) clock += dt * (calm ? 0.4 : 1);
      const ts = clock / 1000;
      g.fillStyle = "#1A1310"; g.fillRect(0, 0, W, H);
      const rot = ts * 0.004, px = -80, py = -120, c = Math.cos(rot), sn = Math.sin(rot);
      for (const st of stars) {
        const x = px + (st.x - px) * c - (st.y - py) * sn, y = py + (st.x - px) * sn + (st.y - py) * c;
        if (x < 0 || x > W || y < 0 || y > H) continue;
        const a = st.a * (0.65 + 0.35 * Math.sin(ts * st.sp + st.tw));
        g.fillStyle = `rgba(246,231,214,${a.toFixed(3)})`; g.beginPath(); g.arc(x, y, st.r, 0, 7); g.fill();
      }
      // Eased by time, not by frame: the moon keeps pace with the sheet on any screen.
      k = still.matches || !moving ? goal : k + (goal - k) * (1 - Math.exp(-dt / (up ? 130 : 55)));
      // The sign's figure, between the moon's label and the mirror; it fades as the sheet rises over it.
      if (tonight.current.moonSign !== drawn) { drawn = tonight.current.moonSign; fig = figurePoints(drawn); }
      if (1 - k > 0.02) {
        g.globalAlpha = 1 - k;
        const bx = (W - 150) / 2 + 4, by = safe + 132;
        for (const [x, y, ph, sp] of fig.dots) {
          const a = 0.34 + 0.2 * Math.sin(ts * sp + ph);
          g.fillStyle = `rgba(246,231,214,${a.toFixed(3)})`; g.beginPath(); g.arc(bx + x, by + y, 0.75, 0, 7); g.fill();
        }
        g.fillStyle = "rgba(246,231,214,.95)";
        for (const [x, y] of fig.stars) { g.beginPath(); g.arc(bx + x, by + y, 2.3, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      }
      // At the door it is only the night: no moon, no figure.
      if (sheet !== "auth") moon(W - 90 + k * 48, safe + 72 - k * 50, 30 - k * 14);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lit = Math.round(s.illumination * 100);
  // On the day she changes sign, say when. Found once and kept until it happens.
  const turn = useRef<{ at: Date; sign: string } | null>(null);
  if (!turn.current || +turn.current.at <= Date.now()) turn.current = nextIngress();
  const { at, sign: next } = turn.current, soon = +at - Date.now() < 18 * 3600e3, clock = at.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  return (
    <div className="sky-bg" aria-hidden={false}>
      <canvas ref={ref} aria-hidden />
      <a className="sky-label" href="#moon" aria-label={t(`How the moon works. Moon in ${s.moonSign}, ${lit}% lit`, `Cómo funciona la luna. Luna en ${sign(s.moonSign)}, ${lit}% iluminada`)}>
        {t(`Moon in ${s.moonSign}`, `Luna en ${sign(s.moonSign)}`)} <span className="glyph">{GLYPH[gi]}{"\uFE0E"}</span> · {t(`${lit}% lit`, `${lit}% iluminada`)}
        <b>{phase(s.phase)} <i aria-hidden>›</i></b>
        {soon && <small>{t(`Enters ${next} at ${clock}`, `Entra en ${sign(next)} a las ${clock}`)}</small>}
      </a>
      <a className="sky-moon" href="#moon" tabIndex={-1} aria-hidden />
    </div>
  );
}
