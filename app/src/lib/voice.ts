import { useEffect, useRef, useState } from "react";

// Browser speech-to-text where it exists (Safari, Chrome). Elsewhere the keyboard's own mic does the job.
const SR: any = typeof window !== "undefined" && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
export const canListen = !!SR;

export function useVoice(lang = navigator.language) {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const rec = useRef<any>(null);
  const base = useRef("");

  useEffect(() => () => rec.current?.abort(), []);

  function start() {
    if (!SR) return false;
    const r = new SR();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    base.current = text ? text + " " : "";
    r.onresult = (ev: any) => {
      let s = "";
      for (let i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript;
      setText(base.current + s);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    r.start(); rec.current = r; setListening(true);
    return true;
  }
  function stop() { rec.current?.stop(); setListening(false); }
  return { listening, text, setText, start, stop };
}
