// One engraved full moon; the shadow is computed for the exact phase (0 = new, 180 = full).
const C = { x: 517, y: 515.5, r: 468 };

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
    <svg viewBox="0 0 1024 1024" width={size} height={size} role="img" aria-label={label ?? "Moon"} className="moon">
      <defs><clipPath id="disc"><circle cx={C.x} cy={C.y} r={C.r} /></clipPath></defs>
      <image href="/art/moon.webp" x="0" y="0" width="1024" height="1024" clipPath="url(#disc)" />
      {!full && <path d={shadowPath(phase)} fill="rgba(20,15,11,.86)" />}
      <circle cx={C.x} cy={C.y} r={C.r - 8} fill="none" stroke="#c08a2b" strokeOpacity=".7" strokeWidth="56" />
    </svg>
  );
}
