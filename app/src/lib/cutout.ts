// Cutting something out of a photo by tapping it. It runs here, on the phone: the photo isn't sent anywhere.
// The scissors (about 9 MB) are fetched the first time and kept.
import type { InteractiveSegmenter } from "@mediapipe/tasks-vision";

let scissors: Promise<InteractiveSegmenter> | null = null;
export function getScissors() {
  scissors ??= (async () => {
    const { InteractiveSegmenter } = await import("@mediapipe/tasks-vision");
    return InteractiveSegmenter.createFromOptions({ wasmLoaderPath: "/cutout/vision_wasm_internal.js", wasmBinaryPath: "/cutout/vision_wasm_internal.wasm" },
      { baseOptions: { modelAssetPath: "/cutout/magic_touch.tflite", delegate: "CPU" }, outputConfidenceMasks: true, outputCategoryMask: false });
  })();
  scissors.catch(() => { scissors = null; });
  return scissors;
}

export interface Mask { w: number; h: number; a: Uint8ClampedArray } // 0 out, 255 in
export async function cutAt(photo: HTMLCanvasElement, x: number, y: number): Promise<Mask> {
  const r = (await getScissors()).segment(photo, { keypoint: { x, y } }), m = r.confidenceMasks![0];
  const f = m.getAsFloat32Array(), a = new Uint8ClampedArray(f.length);
  for (let i = 0; i < f.length; i++) a[i] = ((f[i] - 0.3) / 0.4) * 255; // a soft edge, not a jagged one
  const out = { w: m.width, h: m.height, a }; r.close();
  fillHoles(out);
  return out;
}
export const join = (ms: Mask[]): Mask | null => ms.length ? ms.slice(1).reduce((t, m) => { t.a.forEach((v, i) => { if (m.a[i] > v) t.a[i] = m.a[i]; }); return t; }, { ...ms[0], a: ms[0].a.slice() }) : null;

// The empty spots inside the thing (the coffee in the cup) are part of it: whatever can't be reached from the border is filled.
function fillHoles({ w, h, a }: Mask) {
  const out = new Uint8Array(w * h), stack: number[] = [];
  const visit = (i: number) => { if (!out[i] && a[i] < 128) { out[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1); }
  while (stack.length) { const i = stack.pop()!, x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i < w * (h - 1)) visit(i + w); }
  for (let i = 0; i < a.length; i++) if (!out[i] && a[i] < 128) a[i] = 255;
}

export function maskCanvas(m: Mask, color = [0, 0, 0]) {
  const c = document.createElement("canvas"); c.width = m.w; c.height = m.h;
  const d = new ImageData(m.w, m.h); m.a.forEach((v, i) => { d.data.set([color[0], color[1], color[2], v], i * 4); });
  c.getContext("2d")!.putImageData(d, 0, 0); return c;
}

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; };
const LONG = 760; // the long side of a sticker
// The piece, trimmed, with a pale border all around as if punched from a sheet.
export function sticker(photo: HTMLCanvasElement, m: Mask): HTMLCanvasElement | null {
  let x0 = m.w, y0 = m.h, x1 = 0, y1 = 0;
  for (let i = 0; i < m.a.length; i++) if (m.a[i] > 100) { const x = i % m.w, y = (i / m.w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 8 || y1 - y0 < 8) return null;
  const fx = photo.width / m.w, fy = photo.height / m.h, sw = (x1 - x0 + 1) * fx, sh = (y1 - y0 + 1) * fy, k = Math.min(1, LONG / Math.max(sw, sh));
  const w = sw * k, h = sh * k, pad = Math.max(6, Math.max(w, h) * 0.022);
  const piece = canvas(w, h), g = piece.getContext("2d")!; g.imageSmoothingQuality = "high";
  g.drawImage(photo, x0 * fx, y0 * fy, sw, sh, 0, 0, w, h); g.globalCompositeOperation = "destination-in"; g.drawImage(maskCanvas(m), x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, w, h);
  const shape = canvas(w, h), s = shape.getContext("2d")!; s.drawImage(piece, 0, 0); s.globalCompositeOperation = "source-in"; s.fillStyle = "#FBF6EF"; s.fillRect(0, 0, w, h);
  const out = canvas(w + pad * 2, h + pad * 2), o = out.getContext("2d")!;
  for (let a = 0; a < 40; a++) o.drawImage(shape, pad + Math.cos((a / 40) * 2 * Math.PI) * pad * 0.9, pad + Math.sin((a / 40) * 2 * Math.PI) * pad * 0.9);
  o.drawImage(piece, pad, pad);
  return out;
}
// The whole photo, as a little print.
export function print(photo: HTMLCanvasElement): HTMLCanvasElement {
  const k = Math.min(1, (LONG - 60) / Math.max(photo.width, photo.height)), w = photo.width * k, h = photo.height * k, pad = 22;
  const out = canvas(w + pad * 2, h + pad * 2 + 30), o = out.getContext("2d")!; o.fillStyle = "#FBF6EF"; o.fillRect(0, 0, out.width, out.height); o.drawImage(photo, pad, pad, w, h);
  return out;
}
