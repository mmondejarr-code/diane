import { useMemo, useState } from "react";
import Moon from "../components/Moon";
import { longitude, moonSignAt, nextIngress, phaseName, signOf, SIGNS, starsBehindMoon, turnsFrom } from "../lib/sky";
import { locale, phase, sign, stars, t } from "../lib/i18n";

const GLYPH = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + "\uFE0E");
const DAYS = 29.6, SPAN = DAYS * 864e5;
const norm = (d: number) => ((d % 360) + 360) % 360;
const C = 170; // the middle of the drawing: you, on Earth
const at = (lon: number, r: number): [number, number] => [C - r * Math.cos((lon * Math.PI) / 180), C + r * Math.sin((lon * Math.PI) / 180)]; // Aries begins on the left; signs run the way the Moon travels

// How the moon works, to play with: where it is among the signs, where the Sun is, and what that looks like from here.
export default function MoonPage() {
  const now = useMemo(() => new Date(), []);
  const [when, setWhen] = useState(now.getTime());
  const d = new Date(when), moon = longitude("Moon", d), sun = longitude("Sun", d), apart = norm(moon - sun);
  const lit = Math.round(((1 - Math.cos((apart * Math.PI) / 180)) / 2) * 100), behind = starsBehindMoon(d), here = signOf(moon), its = signOf(sun);

  // The month ahead: every sign the Moon passes through, and its two turning points.
  const month = useMemo(() => {
    const stays: { sign: string; from: number; to: number }[] = [];
    for (let a = now.getTime(); a < now.getTime() + SPAN;) { const n = nextIngress(new Date(a)); stays.push({ sign: moonSignAt(new Date(a)), from: a, to: n.at.getTime() }); a = n.at.getTime(); }
    const { full, fresh } = turnsFrom(now), later = (iso: string, deg: "full" | "fresh") => { const x = +new Date(iso); return x > now.getTime() ? x : +new Date(turnsFrom(new Date(x + 5 * 864e5))[deg]); };
    return { stays, full: later(full, "full"), fresh: later(fresh, "fresh") };
  }, [now]);
  const next = month.stays[1], stay = month.stays.find((x) => when < x.to) ?? month.stays[month.stays.length - 1];
  const time = (x: number) => new Date(x).toLocaleString(locale, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const share = (x: number) => ((x - now.getTime()) / SPAN) * 100;

  const [mx, my] = at(moon, 84), [sx, sy] = at(sun, 154);
  const toSun = (Math.atan2(sy - my, sx - mx) * 180) / Math.PI; // the lit half always faces the Sun
  const wedge = (i: number) => { const [a, b] = at(i * 30, 134), [c, e] = at(i * 30 + 30, 134), [f, g] = at(i * 30 + 30, 106), [h, k] = at(i * 30, 106); return `M${a} ${b}A134 134 0 0 0 ${c} ${e}L${f} ${g}A106 106 0 0 1 ${h} ${k}Z`; };
  const jump = (label: string, x: number) => <button key={label} className={Math.abs(when - x) < 60e3 ? "on" : ""} aria-pressed={Math.abs(when - x) < 60e3} onClick={() => setWhen(x)}>{label}</button>;

  return (
    <main className="page moon-page">
      <a className="link back" href="#today">‹ {t("Today", "Hoy")}</a>
      <h1>{t("How the moon works", "Cómo funciona la luna")}</h1>
      <p className="sub">{t("Slide through the month. You're the dot in the middle.", "Recorre el mes. Tú eres el punto de en medio.")}</p>

      <svg className="dial" viewBox="0 0 340 340" role="img" aria-label={t(`Moon in ${here}, Sun in ${its}, ${lit}% lit`, `Luna en ${sign(here)}, Sol en ${sign(its)}, ${lit}% iluminada`)}>
        <rect width="340" height="340" rx="24" className="deep" />
        {SIGNS.map((s, i) => { const [gx, gy] = at(i * 30 + 15, 120); return <g key={s}><path d={wedge(i)} className={"wedge" + (s === here ? " here" : s === its ? " its" : "")} /><text x={gx} y={gy} className="zod">{GLYPH[i]}</text></g>; })}
        <circle cx={C} cy={C} r="84" className="orbit" />
        <line x1={C} y1={C} x2={sx} y2={sy} className="ray" /><line x1={C} y1={C} x2={mx} y2={my} className="ray" />
        <circle cx={sx} cy={sy} r="13" className="sun" />
        <g transform={`translate(${mx} ${my}) rotate(${toSun})`}><circle r="12" className="far" /><path d="M0 -12A12 12 0 0 1 0 12Z" className="near" /><circle r="12" className="edge" /></g>
        <circle cx={C} cy={C} r="5" className="you" />
      </svg>

      <div className="month">
        <div className="stays" aria-hidden>{month.stays.map((x) => <span key={x.from} className={x === stay ? "on" : ""} style={{ width: Math.min(100, share(x.to)) - share(x.from) + "%" }}>{share(x.to) - share(x.from) > 4 ? GLYPH[SIGNS.indexOf(x.sign)] : ""}</span>)}
          <i className="full" style={{ left: share(month.full) + "%" }} /><i className="fresh" style={{ left: share(month.fresh) + "%" }} /></div>
        <input type="range" min={0} max={SPAN} step={1800e3} value={when - now.getTime()} onChange={(e) => setWhen(now.getTime() + +e.target.value)} aria-label={t("Day of the month ahead", "Día del mes que viene")} aria-valuetext={time(when)} />
      </div>
      <div className="moon-now">
        <Moon phase={apart} size={64} label={phase(phaseName(apart))} />
        <div role="status">
          <p className="lab">{Math.abs(when - now.getTime()) < 60e3 ? t("Right now", "Ahora mismo") : time(when)}</p>
          <p className="mn-sign">{t(`Moon in ${here}`, `Luna en ${sign(here)}`)}</p>
          <p className="fine">{phase(phaseName(apart))} · {t(`${lit}% lit · Sun in ${its}`, `${lit}% iluminada · Sol en ${sign(its)}`)}</p>
          <p className="fine">{t(`Stars behind her: ${behind}`, `Estrellas detrás: ${stars(behind)}`)}</p>
          <p className="fine">{t(`Until ${time(stay.to)}`, `Hasta el ${time(stay.to)}`)}</p>
        </div>
      </div>

      <div className="filters" role="group">
        {jump(t("Now", "Ahora"), now.getTime())}
        {jump(t(`Enters ${next.sign}`, `Entra en ${sign(next.sign)}`), next.from)}
        {jump(t("Full moon", "Luna llena"), month.full)}
        {jump(t("New moon", "Luna nueva"), month.fresh)}
      </div>

      <p className="lab plab">{t("Two clocks at once", "Dos relojes a la vez")}</p>
      <p className="pread">{t("The phase is how much of the lit half you can see. It depends on the angle between the Moon and the Sun, and it goes around in about 29 and a half days.", "La fase es cuánto alcanzas a ver de la mitad iluminada. Depende del ángulo entre la Luna y el Sol, y da la vuelta en unos 29 días y medio.")}</p>
      <p className="pread">{t("The sign is which twelfth of the sky she's crossing. Each takes her about two and a half days, so she goes through all twelve in a month.", "El signo es cuál de las doce partes del cielo va cruzando. Cada una le toma unos dos días y medio, así que pasa por las doce en un mes.")}</p>
      <p className="lab plab">{t("Why a full moon has two signs", "Por qué la luna llena tiene dos signos")}</p>
      <p className="pread">{(() => { const f = moonSignAt(new Date(month.full)), s = signOf(longitude("Sun", new Date(month.full))); return t(`A full moon happens when the Sun and the Moon face each other with you in between, so they're always in opposite signs. The next one is ${time(month.full)}: Moon in ${f}, Sun in ${s}.`, `La luna llena ocurre cuando el Sol y la Luna quedan frente a frente, contigo en medio, así que siempre están en signos opuestos. La próxima es el ${time(month.full)}: Luna en ${sign(f)}, Sol en ${sign(s)}.`); })()}</p>
      <p className="lab plab">{t("Why the stars don't match", "Por qué las estrellas no coinciden")}</p>
      <p className="pread">{t("Signs are twelve equal slices, counted from where the Sun is at the March equinox. The constellations they were named after are the actual stars. They lined up about 2,000 years ago; the Earth wobbles slowly, and they've drifted apart by almost a whole sign.", "Los signos son doce partes iguales, contadas desde donde está el Sol en el equinoccio de marzo. Las constelaciones que les dieron nombre son las estrellas de verdad. Coincidían hace unos 2,000 años; la Tierra se bambolea despacio y ya se separaron casi un signo entero.")}</p>
      <p className="pread">{t("Western astrology, which I use, reads the slices, because it follows the seasons. The Vedic tradition reads the stars. Two maps of the same sky.", "La astrología occidental, que es la que uso, lee las partes, porque sigue las estaciones. La tradición védica lee las estrellas. Dos mapas del mismo cielo.")}</p>
      <p className="lab plab">{t("When she's about to change sign", "Cuando está por cambiar de signo")}</p>
      <p className="tradition"><span className="tag">{t("Tradition says", "La tradición dice")}</span> {t("She's in one sign at a time, and the change happens at an exact minute. It isn't a blend. Many astrologers do read the last hours in a sign as a time to finish things, not start them.", "Está en un signo a la vez y el cambio ocurre en un minuto exacto. No es una mezcla. Muchos astrólogos sí leen las últimas horas en un signo como un rato para terminar cosas, no para empezarlas.")}</p>
      <p className="fine">{t("If a day feels like both, write it down. I'll keep count and we'll see who's right.", "Si un día se siente como los dos, escríbelo. Yo llevo la cuenta y vemos quién tiene razón.")}</p>
    </main>
  );
}
