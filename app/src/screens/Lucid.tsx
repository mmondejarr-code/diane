import { useEffect, useState } from "react";
import type { Entry } from "../lib/db";
import { canRemind, dreamSigns, loadReminders, practice, remindedHere, saveReminders, setPractice, stepOf, testReminder, turnOffReminders, turnOnReminders, usual, type Practice } from "../lib/lucid";
import type { Reminders } from "../lib/when";
import { locale, t } from "../lib/i18n";

// Four weeks, one thing at a time: remember, ask, intend, stay. After LaBerge's laboratory work and the Tibetan yogas of dream and sleep.
const STEPS = (): { name: string; what: string; how: string[] }[] => [
  { name: t("Remember", "Recordar"), what: t("You can't wake up inside a dream you don't remember. This week, only catch them.", "No puedes despertar dentro de un sueño que no recuerdas. Esta semana, solo atrápalos."),
    how: [t("When you wake, don't move. Ask: what was I just doing?", "Al despertar, no te muevas. Pregúntate: ¿qué estaba haciendo?"), t("Tell me one image, even if it makes no sense.", "Cuéntame una imagen, aunque no tenga sentido."), t("Nothing came? Log the feeling you woke up with.", "¿No salió nada? Anota la sensación con la que despertaste.")] },
  { name: t("Ask", "Preguntar"), what: t("Habits follow you into sleep. Ask by day, and one night you'll ask in there.", "Los hábitos te siguen al sueño. Pregunta de día y una noche vas a preguntar allá adentro."),
    how: [t("A few times a day, stop: am I dreaming? Mean it.", "Varias veces al día, detente: ¿estoy soñando? En serio."), t("Read something, look away, read it again. In dreams, text rarely holds still.", "Lee algo, voltea, léelo otra vez. En los sueños, las letras casi nunca se quedan quietas."), t("Ask every time you see one of your dream signs.", "Pregunta cada vez que veas una de tus señales.")] },
  { name: t("Intend", "Proponérselo"), what: t("The last thought before sleep is the one that stays up working.", "El último pensamiento antes de dormir es el que se queda trabajando."),
    how: [t("In bed, take a dream you remember and replay it.", "En la cama, toma un sueño que recuerdes y vuelve a pasarlo."), t("At the strange part, picture yourself noticing: this is a dream.", "En la parte rara, imagina que te das cuenta: esto es un sueño."), t("Repeat, slowly, until you drift off: next time I'm dreaming, I'll know.", "Repite despacio hasta dormirte: la próxima vez que sueñe, me voy a dar cuenta.")] },
  { name: t("Stay", "Quedarse"), what: t("Knowing is easy to lose. Most people get excited and wake up.", "Darse cuenta se pierde fácil. Casi todos se emocionan y despiertan."),
    how: [t("Once you know, don't rush. Rub your hands together, touch something.", "Cuando lo sepas, no corras. Frótate las manos, toca algo."), t("Then get curious: ask the dream what it wants to show you.", "Luego, curiosidad: pregúntale al sueño qué te quiere enseñar."), t("The Tibetan tradition goes further: fall asleep resting on a soft light at the heart, and keep a thread of awareness in the dark.", "La tradición tibetana va más lejos: dormirse descansando en una luz suave en el corazón y mantener un hilo de atención en la oscuridad.")] },
];

// For when the four weeks are second nature: the two techniques that ask the most of you.
const FURTHER = (): { name: string; line: string; why: string; how: string[]; care: string }[] => [
  { name: t("Wake, then back to bed", "Despertar y volver a dormir"), line: t("The most effective, at the cost of some sleep", "La más efectiva, a cambio de algo de sueño"),
    why: t("The longest dreams come in the last hours of the night. Wake just before them, clear your head a little, and you go back in half awake.", "Los sueños más largos llegan en las últimas horas de la noche. Si despiertas justo antes y te despejas un poco, vuelves a entrar a medio despertar."),
    how: [t("Set an alarm for about five hours after you fall asleep.", "Pon una alarma unas cinco horas después de dormirte."), t("Get up for 20 to 30 minutes. Low light. Read about lucid dreams or write down what you were dreaming; nothing that pulls you into the day.", "Levántate de 20 a 30 minutos. Poca luz. Lee sobre sueños lúcidos o escribe lo que estabas soñando; nada que te meta en el día."), t("Go back to bed and do the week three practice: next time I'm dreaming, I'll know.", "Vuelve a la cama y haz la práctica de la semana tres: la próxima vez que sueñe, me voy a dar cuenta."), t("Sleep as late as you can afterwards.", "Después, duerme hasta tan tarde como puedas.")],
    care: t("Once or twice a week at most, and never before a day of driving or anything that needs you sharp. If you sleep badly already, or have trouble falling back asleep, skip this one.", "Una o dos veces por semana, no más, y nunca antes de un día en que manejes o necesites estar al cien. Si ya duermes mal, o te cuesta volver a dormirte, sáltate esta.") },
  { name: t("Falling asleep awake", "Dormirte sin perder el hilo"), line: t("The hardest: your body sleeps, you stay", "La más difícil: el cuerpo se duerme y tú te quedas"),
    why: t("You go straight from waking into the dream without losing the thread. The Tibetan practice of natural light walks near this same door.", "Pasas directo de la vigilia al sueño sin soltar el hilo. La práctica tibetana de la luz natural anda cerca de esta misma puerta."),
    how: [t("Try it after waking and going back to bed, or in a nap. At the start of the night it rarely works.", "Inténtalo al volver a la cama de madrugada, o en una siesta. Al principio de la noche casi nunca funciona."), t("Lie comfortably and let the body go heavy. Don't move, but don't force it either.", "Acuéstate a gusto y deja que el cuerpo pese. No te muevas, pero tampoco te obligues."), t("Count with your breath: one, I'm dreaming; two, I'm dreaming.", "Cuenta con la respiración: uno, estoy soñando; dos, estoy soñando."), t("Lights, shapes and sounds will come. Watch them without grabbing any. When one becomes a scene, step in.", "Van a llegar luces, formas y sonidos. Míralos sin agarrar ninguno. Cuando uno se vuelva una escena, entra."), t("Twenty minutes and nothing? Let it go and sleep.", "¿Veinte minutos y nada? Suéltalo y duerme.")],
    care: t("You may feel you can't move, or that someone is in the room. It's called sleep paralysis: your body is asleep and your mind isn't. It's frightening, usually harmless, and passes in seconds or a few minutes. Don't fight it; breathe slowly and wiggle a finger or a toe. If it happens often or scares you badly, stop, and talk to a doctor.", "Puede que sientas que no te puedes mover, o que hay alguien en el cuarto. Se llama parálisis del sueño: el cuerpo está dormido y la mente no. Asusta, casi siempre es inofensiva y pasa en segundos o en unos minutos. No pelees; respira lento y mueve un dedo de la mano o del pie. Si te pasa seguido o te asusta mucho, déjalo y habla con un médico.") },
];
const alarm = (bed: string) => { const [h, m] = bed.split(":").map(Number); return new Date(2024, 0, 1, h + 5, m).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }); };

export default function Lucid({ entries }: { entries: Entry[] }) {
  const [p, setP] = useState<Practice | null>(practice());
  const save = (x: Practice | null) => { setPractice(x); setP(x); };
  const steps = STEPS(), now = p ? stepOf(p) : 0;
  const [look, setLook] = useState<number | null>(null);
  const [deep, setDeep] = useState<number | null>(null), bed = p?.bed ?? "23:00";
  const at = look ?? now, step = steps[at], signs = dreamSigns(entries);
  const dreams = p ? entries.filter((e) => e.kind === "dream" && e.created_at >= p.since) : [], knew = p ? dreams.filter((e) => p.nights.includes(e.id)).length : 0;
  const back = <a className="link back" href="#dream">‹ {t("Dreams", "Sueños")}</a>;

  if (!p) return (
    <main className="page lucid">
      {back}
      <h1>{t("Awake in the dream", "Despertar en el sueño")}</h1>
      <p className="pread">{t("A lucid dream is one where you know you're dreaming while it happens. It has been measured in sleep laboratories, and Tibetan monks were at it a thousand years earlier.", "Un sueño lúcido es aquel en el que sabes que estás soñando mientras pasa. Se ha medido en laboratorios de sueño, y los monjes tibetanos llevaban mil años en eso.")}</p>
      <p className="pread">{t("It's a skill. A few minutes a day for four weeks, and patience: some people take days, others months.", "Es una habilidad. Unos minutos al día durante cuatro semanas, y paciencia: hay quien tarda días y quien tarda meses.")}</p>
      <button className="btn wide start" onClick={() => { save({ since: new Date().toISOString(), nights: [] }); scrollTo(0, 0); }}>{t("Start the practice", "Empezar la práctica")}</button>
      <p className="fine">{t("If you're sleeping badly, or if you've been having trouble telling what's real, leave this for another time. If you have epilepsy, narcolepsy, or a history of psychosis or mania, ask your doctor first. Sleep comes first.", "Si estás durmiendo mal, o si últimamente te cuesta distinguir qué es real, déjalo para otro momento. Si tienes epilepsia, narcolepsia o antecedentes de psicosis o manía, pregúntale antes a tu médico. Primero está dormir.")}</p>
    </main>
  );
  return (
    <main className="page lucid">
      {back}
      <p className="lab">{t(`Week ${Math.floor((Date.now() - +new Date(p.since)) / (7 * 864e5)) + 1}`, `Semana ${Math.floor((Date.now() - +new Date(p.since)) / (7 * 864e5)) + 1}`)}</p>
      <h1>{t("Awake in the dream", "Despertar en el sueño")}</h1>
      <div className="steps" role="group" aria-label={t("The four weeks", "Las cuatro semanas")}>{steps.map((s, i) => <button key={s.name} className={(i === at ? "on" : "") + (i <= now ? " open" : "")} aria-pressed={i === at} onClick={() => setLook(i)}><i>{i + 1}</i>{s.name}</button>)}</div>
      <section className="ptop">
        <p className="lab accent">{at === now ? t("Now", "Ahora") : at < now ? t("Before", "Antes") : t("Coming up", "Lo que sigue")}</p>
        <p className="mn-sign">{step.what}</p>
        <ol className="how">{step.how.map((h) => <li key={h}>{h}</li>)}</ol>
      </section>

      <p className="lab plab">{t("Going further", "Ir más lejos")}</p>
      <p className="fine">{now < 3 ? t("Stronger and more demanding. They work best once you remember your dreams easily, around week four.", "Más potentes y más exigentes. Funcionan mejor cuando ya recuerdas tus sueños con facilidad, hacia la semana cuatro.") : t("Stronger and more demanding. For nights when you can sleep in.", "Más potentes y más exigentes. Para noches en las que puedas dormir hasta tarde.")}</p>
      <div className="group further">{FURTHER().map((f, i) => (
        <div key={f.name}>
          <button className="set link-row" aria-expanded={deep === i} onClick={() => setDeep(deep === i ? null : i)}><b>{f.name}<small>{f.line}</small></b><span aria-hidden>›</span></button>
          {deep === i && <div className="deep-in">
            <p>{f.why}</p>
            <ol className="how">{f.how.map((h) => <li key={h}>{h}</li>)}</ol>
            {i === 0 && <div className="alarm"><label>{t("I fall asleep around", "Me duermo como a las")}<input type="time" value={bed} onChange={(e) => e.target.value && save({ ...p, bed: e.target.value })} /></label>
              <p>{t("Set your phone's alarm for", "Pon la alarma del teléfono a las")} <b>{alarm(bed)}</b></p></div>}
            <p className="care"><span className="tag">{t("Take care", "Cuídate")}</span> {f.care}</p>
          </div>}
        </div>))}</div>

      <p className="lab plab">{t("Your dream signs", "Tus señales de sueño")}</p>
      {signs.length ? <><div className="signs">{signs.map((s) => <span key={s}>{s}</span>)}</div><p className="fine">{t("They keep turning up in your dreams. When you see one awake, ask if you're dreaming.", "Se repiten en tus sueños. Cuando veas una con los ojos abiertos, pregúntate si estás soñando.")}</p></>
        : <p className="fine">{t("Tell me a few dreams and I'll show you what repeats.", "Cuéntame unos cuantos sueños y te enseño qué se repite.")}</p>}

      <p className="lab plab">{t("Reminders", "Recordatorios")}</p>
      <Remind />

      <p className="lab plab">{t("So far", "Hasta ahora")}</p>
      <p className="pread">{dreams.length === 0 ? t("No dreams logged since you started. That's week one's whole job.", "Ningún sueño anotado desde que empezaste. Ese es todo el trabajo de la primera semana.") : t(`${dreams.length} ${dreams.length === 1 ? "dream" : "dreams"} remembered. In ${knew} of them, you knew.`, `${dreams.length} ${dreams.length === 1 ? "sueño recordado" : "sueños recordados"}. En ${knew}, te diste cuenta.`)}</p>
      <p className="fine">{t("When it happens, open that dream and mark it.", "Cuando pase, abre ese sueño y márcalo.")}</p>
      <button className="link danger delete" onClick={async () => { if (confirm(t("Stop the practice? Your dreams stay; the reminders stop.", "¿Dejar la práctica? Tus sueños se quedan; los recordatorios se apagan."))) { await turnOffReminders().catch(() => {}); save(null); } }}>{t("Stop the practice", "Dejar la práctica")}</button>
    </main>
  );
}

function Remind() {
  const can = canRemind();
  const [r, setR] = useState<Reminders>(usual);
  const [state, setState] = useState<"loading" | "off" | "on" | "missing">("loading");
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  useEffect(() => { let live = true; Promise.all([loadReminders(), remindedHere()]).then(([x, here]) => { if (!live) return; if (x.set) setR(x.set); setState(!x.ready ? "missing" : here ? "on" : "off"); }).catch(() => live && setState("missing")); return () => { live = false; }; }, []);
  const oops = t("That didn't work. Try again in a moment.", "No se pudo. Prueba otra vez en un momento.");
  async function change(x: Reminders) { const was = r; setR(x); setSay(null); if (state === "on") try { await saveReminders(x); } catch { setR(was); setSay(oops); } }
  async function on() {
    setBusy(true); setSay(null);
    try { if ((await turnOnReminders(r)) === "on") { setState("on"); setSay(t("They're on. Try one now to be sure.", "Listos. Prueba uno ahora para estar seguros.")); } else setSay(t("Your phone said no. You can allow it in Settings, Notifications, Diane.", "Tu teléfono dijo que no. Puedes permitirlo en Ajustes, Notificaciones, Diane.")); }
    catch (e) { console.error(e); setSay(oops); }
    setBusy(false);
  }
  async function off() { setBusy(true); try { await turnOffReminders(); setState("off"); setSay(null); } catch { setSay(oops); } setBusy(false); }
  async function test() { setBusy(true); try { await testReminder(); setSay(t("Sent. It should arrive in a few seconds.", "Enviado. Debe llegar en unos segundos.")); } catch (e: any) { setSay(e.message); } setBusy(false); }

  if (can === "home") return <p className="fine">{t("On iPhone, reminders only work from the Home Screen: in Safari, tap Share, then Add to Home Screen, and open Diane from there.", "En iPhone, los recordatorios solo funcionan desde la pantalla de inicio: en Safari, toca Compartir, luego Agregar a inicio, y abre Diane desde ahí.")}</p>;
  if (can === "no" || state === "missing") return <p className="fine">{t("Reminders aren't available here yet.", "Aquí todavía no hay recordatorios.")}</p>;
  const time = (k: "night" | "morning", label: string, first: string) => (
    <div className="set"><span>{label}</span><span className="when">{r[k] && <input type="time" value={r[k]!.slice(0, 5)} onChange={(e) => e.target.value && change({ ...r, [k]: e.target.value })} aria-label={label} />}
      <span className="seg" role="group" aria-label={label}>{([[true, t("On", "Sí")], [false, t("Off", "No")]] as const).map(([v, l]) => <button key={l} className={!!r[k] === v ? "on" : ""} aria-pressed={!!r[k] === v} onClick={() => change({ ...r, [k]: v ? r[k] ?? first : null })}>{l}</button>)}</span></span></div>
  );
  return (
    <>
      <div className="group">
        <div className="set"><span>{t("Am I dreaming? By day", "¿Estoy soñando? De día")}</span><span className="count"><button aria-label={t("Fewer", "Menos")} disabled={r.checks <= 0} onClick={() => change({ ...r, checks: r.checks - 1 })}>−</button><b>{r.checks}</b><button aria-label={t("More", "Más")} disabled={r.checks >= 6} onClick={() => change({ ...r, checks: r.checks + 1 })}>+</button></span></div>
        {time("night", t("Before sleep", "Antes de dormir"), "22:30")}
        {time("morning", t("On waking", "Al despertar"), "07:30")}
      </div>
      {state === "on" ? <div className="row spread"><button className="link" onClick={test} disabled={busy}>{t("Send me one now", "Mándame uno ahora")}</button><button className="link" onClick={off} disabled={busy}>{t("Turn off on this phone", "Apagar en este teléfono")}</button></div>
        : <button className="btn wide start" onClick={on} disabled={busy || state === "loading"}>{busy ? t("One moment…", "Un momento…") : t("Turn on reminders", "Activar recordatorios")}</button>}
      {say && <p className="fine" role="status">{say}</p>}
      <p className="fine">{t("The daytime ones come at a different time each day, between 10 in the morning and 8:30 at night. They never mention your journal.", "Los de día llegan a una hora distinta cada vez, entre las 10 de la mañana y las 8:30 de la noche. Nunca mencionan tu diario.")}</p>
    </>
  );
}
