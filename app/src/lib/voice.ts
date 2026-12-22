import { useEffect, useRef, useState } from "react";
import { joinPieces } from "./unglue";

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
// Not on iPhone or iPad: there a second use of the mic takes it from speech recognition, which then hears nothing and says nothing.
// The mirror still breathes while listening there; it just doesn't follow the volume.
const APPLE_TOUCH = typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
let meter: { stop: () => void } | null = null;
async function startMeter() {
  if (APPLE_TOUCH || localStorage.getItem("diane:meter") === "off" || !navigator.mediaDevices?.getUserMedia) return;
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

// Keep the screen awake while listening: when the phone dims and locks, Safari stops the microphone.
let lock: any = null, wanted = false;
async function wake() { wanted = true; try { lock = await (navigator as any).wakeLock?.request("screen"); } catch { /* not allowed here */ } }
function sleep() { wanted = false; lock?.release?.(); lock = null; }
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (wanted && !document.hidden) wake(); });

export function useVoice() {
  const [listening, setListening] = useState(false);
  const [text, setTextState] = useState("");
  const rec = useRef<any>(null);
  const latest = useRef("");   // the text so far, for picking up again after Safari stops on its own
  const want = useRef(false);  // true from your tap on the mirror until you stop
  const tries = useRef(0);
  const setText = (v: string) => { latest.current = v; setTextState(v); };

  useEffect(() => () => { want.current = false; rec.current?.abort(); stopMeter(); sleep(); }, []);

  function finish() { want.current = false; stopMeter(); sleep(); setListening(false); }

  function listen() {
    const r = new SR();
    r.lang = voiceLang(); r.continuous = true; r.interimResults = true;
    const base = latest.current ? latest.current.replace(/\s+$/, "") + " " : "";
    r.onresult = (ev: any) => {
      tries.current = 0;
      const parts: string[] = [];
      for (let i = 0; i < ev.results.length; i++) parts.push(ev.results[i][0].transcript);
      setText(joinPieces([base, ...parts]) + (base && !parts.length ? " " : ""));
    };
    r.onstart = () => { if (!meter) startMeter(); wake(); };
    // Safari ends listening after a pause or a hiccup. While you haven't stopped, start again, keeping what was said.
    r.onend = () => {
      if (want.current && !document.hidden && tries.current < 8) { tries.current++; try { listen(); return; } catch { /* fall through */ } }
      finish();
    };
    r.onerror = (ev: any) => {
      if (ev?.error === "audio-capture" && localStorage.getItem("diane:meter") !== "off") localStorage.setItem("diane:meter", "off");
      if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") want.current = false;
    };
    r.start(); rec.current = r;
  }

  function start() {
    if (!SR) return false;
    want.current = true; tries.current = 0;
    listen(); setListening(true);
    return true;
  }
  function stop() { want.current = false; rec.current?.stop(); finish(); }
  return { listening, text, setText, start, stop };
}
