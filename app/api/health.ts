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
  // Call the real handlers the way the app does (POST, no sign-in): they should answer "Sign in first." (401), not crash.
  for (const name of ["today", "diane", "patterns"]) {
    try {
      const m: any = await import(`./${name}.js`);
      const r: Response = await m.POST(new Request(`https://x/api/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }));
      out[`call ${name}`] = `${r.status} ${(await r.text()).slice(0, 200)}`;
    } catch (e: any) { out[`call ${name}`] = `CRASH ${String(e?.stack ?? e).slice(0, 400)}`; }
  }
  out.env = ["ANTHROPIC_API_KEY", "SUPABASE_URL", "SUPABASE_ANON_KEY"].map((k) => `${k}:${process.env[k] ? "set" : "missing"}`).join(" ");
  return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json" } });
}
