import { SIGNS, type Chart } from "../lib/sky";
import { t } from "../lib/i18n";

const GLYPH: Record<string, string> = { Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇" };
const SIGN_GLYPH = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
const T = "︎"; // text style, never emoji

// A plain natal wheel. The ascendant sits at 9 o'clock, as on a paper chart.
export default function ChartWheel({ chart, draw = true }: { chart?: Chart | null; draw?: boolean }) {
  const cx = 512, cy = 512, R = 470, r = 380;
  const rot = chart?.asc ?? 0;
  const pos = (lon: number, rad: number) => {
    const a = ((180 + lon - rot) * Math.PI) / 180;
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)];
  };
  return (
    <div className="chart">
      {(
        <svg viewBox="0 0 1024 1024" className={chart && draw ? "drawing" : ""} aria-label={t("Your birth chart", "Tu carta natal")}>
          <circle cx={cx} cy={cy} r={R} className="ln" />
          <circle cx={cx} cy={cy} r={r} className="ln" />
          {SIGNS.map((s, i) => {
            const [x1, y1] = pos(i * 30, r), [x2, y2] = pos(i * 30, R), [tx, ty] = pos(i * 30 + 15, (R + r) / 2);
            return (
              <g key={s}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} className="ln" />
                <text x={tx} y={ty} className="sg" style={{ animationDelay: `${0.6 + i * 0.05}s` }}>{SIGN_GLYPH[i] + T}</text>
              </g>
            );
          })}
          {chart?.cusps?.map((c, i) => {
            if (i === 0 || i === 6) return null; // the horizon is drawn below
            const [x1, y1] = pos(c, 96), [x2, y2] = pos(c, r), [nx, ny] = pos(c + 6, 128);
            return (
              <g key={"h" + i}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} className={i === 3 || i === 9 ? "mx" : "hs"} />
                <text x={nx} y={ny} className="hn">{i + 1}</text>
              </g>
            );
          })}
          {chart?.cusps && <><circle cx={cx} cy={cy} r={96} className="ln" /><text {...(() => { const [x, y] = pos(chart.cusps![0] + 6, 128); return { x, y }; })()} className="hn">1</text><text {...(() => { const [x, y] = pos(chart.cusps![6] + 6, 128); return { x, y }; })()} className="hn">7</text></>}
          {chart?.asc != null && (() => { const [x1, y1] = pos(chart!.asc!, r); const [x2, y2] = pos(chart!.asc! + 180, r); return <line x1={x1} y1={y1} x2={x2} y2={y2} className="ax" />; })()}
          {chart?.planets.map((p, i) => {
            const [x, y] = pos(p.lon, r - 60 - (i % 3) * 62);
            return <text key={p.name} x={x} y={y} className="pl" style={{ animationDelay: `${1.3 + i * 0.12}s` }}>{GLYPH[p.name] + T}</text>;
          })}
        </svg>
      )}
    </div>
  );
}
