import webpush from "web-push";
import { admin, clip, failed, json, userOf } from "./_shared.js";
import { dueNow, type Kind, type Reminders } from "../src/lib/when.js";

// Sends the reminders of the lucid dreaming practice. The database's clock calls "run" every five minutes with a secret of its
// own; the app asks for the public key, and for one test message to the person's own phones.
// Nothing from the journal goes in a notification: it can be read on a locked screen.
const SAY: Record<Kind, [string, string][]> = {
  check: [
    ["Are you dreaming right now?", "¿Estás soñando ahora mismo?"],
    ["Read something twice. Did it change?", "Lee algo dos veces. ¿Cambió?"],
    ["Look at your hands. How many fingers?", "Mírate las manos. ¿Cuántos dedos?"],
    ["How did you get here? Really.", "¿Cómo llegaste hasta aquí? De verdad."],
    ["Everything looks normal. That's what a dream would say.", "Todo parece normal. Eso diría un sueño."],
    ["Look away and back. Is it all still there?", "Voltea y vuelve a mirar. ¿Sigue todo ahí?"],
  ],
  night: [
    ["Before you sleep: next time I'm dreaming, I'll know it.", "Antes de dormir: la próxima vez que sueñe, me voy a dar cuenta."],
    ["Lights out soon. Take one dream you know and picture noticing it.", "Ya casi a dormir. Toma un sueño que conozcas e imagina que te das cuenta."],
    ["Phone down after this one. Tonight you might catch it.", "Después de esto, suelta el teléfono. Hoy puede que lo caches."],
  ],
  morning: [
    ["Don't move yet. What were you dreaming?", "No te muevas todavía. ¿Qué estabas soñando?"],
    ["Before it fades: one image is enough.", "Antes de que se borre: con una imagen basta."],
    ["Anything from the other side?", "¿Algo del otro lado?"],
  ],
};
const HOSTS = /^(web\.push\.apple\.com|[\w-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)$/;

async function secrets(): Promise<Record<string, string>> {
  const read = async () => Object.fromEntries(((await admin("app_secrets?select=key,value")) as { key: string; value: string }[]).map((r) => [r.key, r.value]));
  const s = await read();
  if (s.vapid) return s;
  // First time: make the notification keys and keep them. If two calls race, the first to write wins.
  await admin("app_secrets?on_conflict=key", { method: "POST", body: JSON.stringify([{ key: "vapid", value: JSON.stringify(webpush.generateVAPIDKeys()) }]), headers: { prefer: "resolution=ignore-duplicates,return=minimal" } });
  return read();
}

interface Sub { endpoint: string; user_id: string; sub: webpush.PushSubscription }
async function send(subs: Sub[], kind: Kind, i: number, lang: string, vapid: { publicKey: string; privateKey: string }, subject: string) {
  const pool = SAY[kind], body = pool[i % pool.length][lang === "es" ? 1 : 0], to = kind === "morning" ? "/#dream" : "/#lucid";
  await Promise.all(subs.map(async (s) => {
    try {
      if (!HOSTS.test(new URL(s.sub.endpoint).host)) throw Object.assign(new Error("unknown push service"), { statusCode: 410 });
      await webpush.sendNotification(s.sub, JSON.stringify({ body, to, tag: kind }), { vapidDetails: { subject, ...vapid }, TTL: 1800, timeout: 10000 });
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: "DELETE", headers: { prefer: "return=minimal" } }); // that phone is gone
      else console.error("push:", e?.statusCode, e?.message);
    }
  }));
}

export const config = { maxDuration: 60 };
export const POST = (req: Request) => handle(req).catch((e) => failed(e));

async function handle(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { action?: string; lang?: string }, subject = new URL(req.url).origin.replace(/^http:/, "https:");
  if (body.action === "run") {
    const s = await secrets(), given = req.headers.get("x-diane-cron");
    if (!s.cron || given !== s.cron) return json({ error: "No." }, 403);
    const now = new Date(), vapid = JSON.parse(s.vapid), subs = (await admin("push_subs?select=endpoint,user_id,sub&limit=5000")) as Sub[];
    const people = (await admin("reminders?select=*&limit=5000")) as (Reminders & { user_id: string; sent: string[]; ran_at: string })[];
    let n = 0;
    for (const p of people) {
      const mine = subs.filter((x) => x.user_id === p.user_id); if (!mine.length) continue;
      let due; try { due = dueNow(p.user_id, now, p, p.sent); } catch { continue; } // an unknown time zone shouldn't stop the others
      if (!due.length) continue;
      // Marked first, and only by whoever gets there first: better one missed than the same one twice.
      const took = (await admin(`reminders?user_id=eq.${p.user_id}&ran_at=eq.${encodeURIComponent(p.ran_at)}`, { method: "PATCH", body: JSON.stringify({ sent: [...p.sent, ...due.map((d) => d.key)].slice(-16), ran_at: now.toISOString() }) })) as unknown[];
      if (!took.length) continue;
      const d = due[due.length - 1]; // if several piled up, the latest is enough
      await send(mine, d.kind, d.minute + +d.key.slice(8, 10), p.lang, vapid, subject); n++;
    }
    return json({ ok: true, sent: n });
  }
  const me = await userOf(req); if (!me) return json({ error: "Sign in first.", code: "signin" }, 401);
  const s = await secrets(), vapid = JSON.parse(s.vapid);
  if (body.action === "key") return json({ key: vapid.publicKey });
  if (body.action === "test") {
    const mine = (await admin(`push_subs?user_id=eq.${me.id}&select=endpoint,user_id,sub`)) as Sub[];
    await send(mine, "check", 0, clip(body.lang, 2), vapid, subject);
    return json({ ok: true, phones: mine.length });
  }
  return json({ error: "Unknown action.", code: "bad" }, 400);
}
