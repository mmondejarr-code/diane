import { useEffect, useRef, useState } from "react";

// Browser speech-to-text where it exists (Safari, Chrome). Elsewhere the keyboard's own mic does the job.
const SR: any = typeof window !== "undefined" && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
export const canListen = !!SR;

// Speech recognition needs to be told the language; it can't detect it. Diane remembers the last choice.
export const LANGS = [{ code: "es-MX", label: "ES" }, { code: "en-US", label: "EN" }] as const;
export function voiceLang(): string {
  return localStorage.getItem("diane:voice") ?? (navigator.language.toLowerCase().startsWith("es") ? "es-MX" : "en-US");
}
export function setVoiceLang(code: string) { localStorage.setItem("diane:voice", code); }

// The ember follows your voice: a level meter on the mic writes --voice (0 to 1) on the page; CSS does the rest.
// iPhone may refuse a second use of the mic while speech recognition runs; if that ever breaks listening, the meter turns itself off for good.
let meter: { stop: () => void } | null = null;
async function startMeter() {
  if (localStorage.getItem("diane:meter") === "off" || !navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let level = 0, raf = 0;
    const tick = () => {
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += v * v;
      const target = Math.min(1, Math.sqrt(sum / buf.length) * 7);
      level += (target - level) * (target > level ? 0.5 : 0.12); // rise fast, fall slowly
      document.documentElement.style.setProperty("--voice", level.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    tick();
    meter = { stop: () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ctx.close(); document.documentElement.style.setProperty("--voice", "0"); } };
  } catch { /* no meter; listening still works */ }
}
function stopMeter() { meter?.stop(); meter = null; }

export function useVoice() {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const rec = useRef<any>(null);
  const base = useRef("");

  useEffect(() => () => { rec.current?.abort(); stopMeter(); }, []);

  function start() {
    if (!SR) return false;
    const r = new SR();
    r.lang = voiceLang(); r.continuous = true; r.interimResults = true;
    base.current = text ? text + " " : "";
    r.onresult = (ev: any) => {
      let s = "";
      for (let i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript;
      setText(base.current + s);
    };
    r.onstart = () => { startMeter(); };
    r.onend = () => { stopMeter(); setListening(false); };
    r.onerror = (ev: any) => {
      stopMeter(); setListening(false);
      if (ev?.error === "audio-capture" && localStorage.getItem("diane:meter") !== "off") localStorage.setItem("diane:meter", "off");
    };
    r.start(); rec.current = r; setListening(true);
    return true;
  }
  function stop() { rec.current?.stop(); stopMeter(); setListening(false); }
  return { listening, text, setText, start, stop };
}
