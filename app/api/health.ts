// Diagnostic: loads each server module on its own and reports which one fails, and why. Safe to open in a browser.
export async function GET() {
  const out: Record<string, string> = { node: process.version };
  const tries: [string, () => Promise<unknown>][] = [
    ["zod", () => import("zod")],
    ["anthropic", () => import("@anthropic-ai/sdk")],
    ["astronomy", () => import("astronomy-engine")],
    ["character", () => import("./_character.js")],
    ["shared", () => import("./_shared.js")],
    ["sky", () => import("../src/lib/sky.js")],
    ["tarot", () => import("../src/lib/tarot.js")],
    ["today", () => import("./today.js")],
    ["diane", () => import("./diane.js")],
  ];
  for (const [name, load] of tries) {
    try { await load(); out[name] = "ok"; } catch (e: any) { out[name] = `FAIL ${e?.code ?? ""} ${String(e?.message ?? e).slice(0, 300)}`; }
  }
  out.env = ["ANTHROPIC_API_KEY", "SUPABASE_URL", "SUPABASE_ANON_KEY"].map((k) => `${k}:${process.env[k] ? "set" : "missing"}`).join(" ");
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json" } });
}
