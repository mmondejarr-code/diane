// Diane's line under the greeting on Today. Dry, specific, one line; she teases herself and the stars, never you.
// Picked in the app, no Claude call: a special day wins, then what you've been doing, then the sky or the hour.
// Each kind has a few versions; the choice changes by day (and part of the day), not on every visit.
import type { Entry, Profile } from "./db";
import type { Sky } from "./sky";
import { t } from "./i18n";

type L = [string, string]; // [English, Spanish]

const HOUR: Record<string, L[]> = {
  early: [
    ["You're up early. Suspicious.", "Madrugaste. Sospechoso."],
    ["Before the day gets its hands on you. Talk.", "Antes de que el día te agarre. Habla."],
    ["Coffee first if you need it. I'll wait.", "Café primero si lo necesitas. Te espero."],
  ],
  morning: [
    ["Tell me before the day edits it.", "Cuéntame antes de que el día lo edite."],
    ["What's on your mind before the noise starts?", "¿Qué traes antes de que empiece el ruido?"],
    ["Morning. Anything you dreamed counts too.", "Buenos días. Lo que soñaste también cuenta."],
  ],
  afternoon: [
    ["Halfway through. How's it actually going?", "Vamos a la mitad. ¿Cómo va de verdad?"],
    ["Tap the mirror. The afternoon slump is valid material.", "Toca el espejo. El bajón de la tarde también es material."],
    ["Quick check-in. Long ones welcome too.", "Revisión rápida. Las largas también se valen."],
  ],
  evening: [
    ["Debrief me. I won't tell anyone. I'm a mirror.", "Cuéntamelo todo. No diré nada. Soy un espejo."],
    ["Tap the mirror. I've got all night.", "Toca el espejo. Tengo toda la noche."],
    ["What stayed with you today?", "¿Qué se te quedó de hoy?"],
  ],
  late: [
    ["Either it's late or it's early. Either way, talk.", "O es muy tarde o muy temprano. Igual, habla."],
    ["Short is fine at this hour.", "A esta hora, corto está bien."],
    ["Can't sleep, or just woke up? Either works.", "¿Sin sueño o recién despertando? Las dos sirven."],
  ],
};

const SIGN: Record<string, L> = {
  Aries: ["Moon in Aries. If you're about to pick a fight, tell me first.", "Luna en Aries. Si vas a pelear con alguien, cuéntamelo primero."],
  Taurus: ["Moon in Taurus. Comfort is allowed. So is a snack.", "Luna en Tauro. Se vale buscar comodidad. Y un antojo."],
  Gemini: ["Moon in Gemini. You'll change your mind twice. Tell me both versions.", "Luna en Géminis. Vas a cambiar de opinión dos veces. Dame las dos versiones."],
  Cancer: ["Moon in Cancer. Feelings at full volume. I'm listening.", "Luna en Cáncer. Emociones a todo volumen. Te escucho."],
  Leo: ["Moon in Leo. Go ahead, be a little dramatic. I'll allow it.", "Luna en Leo. Un poco de drama hoy. Te lo permito."],
  Virgo: ["Moon in Virgo. You've already made a list. Read it to me.", "Luna en Virgo. Ya hiciste una lista. Léemela."],
  Libra: ["Moon in Libra. Can't decide? Say both sides out loud.", "Luna en Libra. ¿No te decides? Dime los dos lados."],
  Scorpio: ["Moon in Scorpio. Whatever you're not saying, say it here.", "Luna en Escorpio. Lo que no estás diciendo, dilo aquí."],
  Sagittarius: ["Moon in Sagittarius. Big ideas today. I'll keep the receipts.", "Luna en Sagitario. Ideas grandes hoy. Yo guardo los recibos."],
  Capricorn: ["Moon in Capricorn. Work talk is allowed. Briefly.", "Luna en Capricornio. Se vale hablar de trabajo. Brevemente."],
  Aquarius: ["Moon in Aquarius. Feeling a little detached? Noted. Talk anyway.", "Luna en Acuario. ¿Poca conexión hoy? Anotado. Habla igual."],
  Pisces: ["Moon in Pisces. Vague is fine today. I'll find the shape.", "Luna en Piscis. Hoy se vale lo vago. Yo le encuentro la forma."],
};

const L = {
  birthday: [["Happy solar return. Yes, I'm going to call it that.", "Feliz retorno solar. Sí, así le voy a decir."], ["Another lap around the Sun. How does it feel from here?", "Otra vuelta al Sol. ¿Cómo se ve desde aquí?"]] as L[],
  eclipse: [["Eclipse season. Things end, things start. Notice which.", "Temporada de eclipses. Algo termina, algo empieza. Fíjate cuál."], ["There's an eclipse close by. People have blamed them for everything since Babylon. What are you blaming it for?", "Hay un eclipse cerca. Les echan la culpa de todo desde Babilonia. ¿Tú de qué lo culpas?"]] as L[],
  fullTomorrow: [["Expect feelings tomorrow. Plan accordingly.", "Mañana vienen emociones. Organízate."], ["The Moon is almost full. So, probably, are you.", "La luna está casi llena. Y tú, probablemente, también."]] as L[],
  full: [["If you're feeling dramatic, that's not you, it's the Moon. Mostly.", "Si hoy todo se siente dramático, no eres tú, es la luna. Casi siempre."], ["Full moon. Things come out. Let them come out here first.", "Luna llena. Las cosas salen. Que salgan aquí primero."]] as L[],
  newMoon: [["Good night to start something. Or to sleep, honestly.", "Buena noche para empezar algo. O para dormir, la verdad."], ["New moon. Clean slate. What goes on it?", "Luna nueva. Hoja en blanco. ¿Qué le escribimos?"]] as L[],
  mercury: [["Mercury's retrograde. Reread that text before you send it.", "Mercurio retrógrado. Relee ese mensaje antes de mandarlo."], ["I don't blame Mercury for everything. Just most things.", "No le echo la culpa de todo a Mercurio. Solo de casi todo."]] as L[],
  first: [["Tap the mirror. Start anywhere. I'll catch up.", "Toca el espejo. Empieza por donde sea. Yo te alcanzo."]] as L[],
  asked: [["You never answered me. I noticed.", "No me contestaste. Me di cuenta."], ["I asked you something. I'm patient, not forgetful.", "Te pregunté algo. Soy paciente, no olvidadiza."]] as L[],
  again: [["Back so soon? Good. I was getting bored.", "¿Ya de vuelta? Qué bueno. Me estaba aburriendo."], ["Round two. Go.", "Segunda ronda. Dale."], ["Something else happened, didn't it.", "Pasó algo más, ¿verdad?"]] as L[],
  afterDream: [["Morning, dreamer. Anything else from the other side?", "Buenos días. ¿Algo más del otro lado?"]] as L[],
  gap: [["{n} days. I missed you, don't let it go to your head.", "{n} días. Te extrañé, que no se te suba."], ["{n} days away. Start with the one thing that stuck.", "{n} días fuera. Empieza por lo que se te quedó."]] as L[],
  monday: [["Monday. Let's get it over with.", "Lunes. Saquémoslo del camino."]] as L[],
  friday: [["Friday. Spill the week.", "Viernes. Suelta la semana."]] as L[],
};

const bucket = (h: number) => (h < 5 ? "late" : h < 9 ? "early" : h < 12 ? "morning" : h < 19 ? "afternoon" : "evening");
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const hash = (s: string) => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const sameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
const daysTo = (iso: string, now: Date) => { const d = new Date(iso); return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 864e5); };

// Her last question, once it has waited a few hours: long enough to tease you about it.
export function unanswered(entries: Entry[], now: Date): Entry | null {
  const e = entries[0]; if (!e?.asking) return null;
  const since = now.getTime() - new Date(e.thread?.at(-1)?.at || e.created_at).getTime();
  return since > 4 * 3600e3 && since < 2 * 864e5 ? e : null;
}

export function quip(now: Date, s: Sky, entries: Entry[], profile: Profile | null): string {
  const h = now.getHours(), b = bucket(h), key = dayKey(now) + b;
  const pick = (xs: L[], salt: string, n?: number) => { const l = xs[hash(key + salt) % xs.length]; return t(l[0], l[1]).replace("{n}", String(n)); };
  const last = entries[0], lastAt = last ? new Date(last.created_at) : null;
  const today = entries.filter((e) => sameDay(new Date(e.created_at), now));

  // A special day wins.
  if (profile?.birth_date && profile.birth_date.slice(5) === `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`) return pick(L.birthday, "b");
  if (s.eclipse) return pick(L.eclipse, "e");
  // Then what you've been doing.
  if (!last) return pick(L.first, "f");
  if (unanswered(entries, now)) return pick(L.asked, "a");
  const gap = Math.floor((now.getTime() - lastAt!.getTime()) / 864e5);
  if (gap >= 4) return pick(L.gap, "g", gap);
  if (today.length && today.every((e) => e.kind === "dream") && h < 12) return pick(L.afterDream, "d");
  if (today.length) return pick(L.again, "r");
  // Then the Moon at its turning points.
  if (s.phase === "Full moon") return pick(L.full, "fm");
  if (daysTo(s.nextFull, now) === 1) return pick(L.fullTomorrow, "ft");
  if (s.phase === "New moon") return pick(L.newMoon, "nm");
  // Otherwise, by day: the hour most days, sometimes the Moon's sign, Mercury, or the weekday.
  const options: (() => string)[] = [() => pick(HOUR[b], "h"), () => pick(HOUR[b], "h2")];
  if (b !== "late") {
    const sg = SIGN[s.moonSign]; if (sg) options.push(() => t(sg[0], sg[1]));
    if (s.retrograde.includes("Mercury")) options.push(() => pick(L.mercury, "m"));
    if (now.getDay() === 1 && h < 14) options.push(() => pick(L.monday, "mo"));
    if (now.getDay() === 5) options.push(() => pick(L.friday, "fr"));
  }
  return options[hash(key + "o") % options.length]();
}
