import { t } from "../lib/i18n";

// The moon at its exact phase (0 = new, 180 = full), drawn in plain SVG.
const C = { x: 50, y: 50, r: 46 };

export function shadowPath(deg: number): string {
  const k = Math.cos((deg * Math.PI) / 180);
  const waxing = deg % 360 < 180;
  const pts: string[] = [];
  const N = 48;
  for (let i = 0; i <= N; i++) { // dark limb, top to bottom
    const t = -1 + (2 * i) / N, e = Math.sqrt(1 - t * t);
    pts.push(`${C.x + (waxing ? -e : e) * C.r},${C.y + t * C.r}`);
  }
  for (let i = N; i >= 0; i--) { // terminator, bottom to top
    const t = -1 + (2 * i) / N, e = Math.sqrt(1 - t * t);
    pts.push(`${C.x + (waxing ? e * k : -e * k) * C.r},${C.y + t * C.r}`);
  }
  return `M${pts.join("L")}Z`;
}

export default function Moon({ phase, size = 40, label }: { phase: number; size?: number; label?: string }) {
  const full = Math.abs(phase - 180) < 3;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={label ?? t("Moon", "Luna")} className="moon">
      <circle cx={C.x} cy={C.y} r={C.r} className="lit" />
      {!full && <path d={shadowPath(phase)} className="dark" />}
      <circle cx={C.x} cy={C.y} r={C.r} className="rim" />
    </svg>
  );
}
