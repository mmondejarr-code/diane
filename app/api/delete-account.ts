import { SB, keyHeaders } from "./_shared.js";
import { failed, json } from "./_shared.js";

// Deletes the signed-in user. Their profile and entries go with them (on delete cascade).
// Needs SUPABASE_SERVICE_ROLE_KEY, which only the server ever sees.
// Any error, anywhere in the handler, comes back as a readable message instead of a bare 500.
export const POST = (req: Request) => handle(req).catch((e) => failed(e, "Couldn't delete right now. Nothing was removed."));

async function handle(req: Request) {
  const { url, anon, svc: admin } = SB();
  if (!url || !anon || !admin) return json({ error: "Account deletion isn't set up on the server yet." }, 503);
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!token) return json({ error: "Sign in first." }, 401);
  const me = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, authorization: `Bearer ${token}` } });
  if (!me.ok) return json({ error: "Sign in first." }, 401);
  const { id } = (await me.json()) as { id: string };
  // Files don't go with the account by themselves: empty this person's folder first.
  const store = (path: string, method: string, body: unknown) => fetch(`${url}/storage/v1/object/${path}`, { method, headers: { ...keyHeaders(admin), "content-type": "application/json" }, body: JSON.stringify(body) });
  for (let i = 0; i < 100; i++) {
    const l = await store("list/pictures", "POST", { prefix: id, limit: 500 });
    const files = l.ok ? ((await l.json()) as { name: string }[]) : []; // no bucket yet, no files
    if (!files.length) break;
    const d = await store("pictures", "DELETE", { prefixes: files.map((f) => `${id}/${f.name}`) });
    if (!d.ok) return json({ error: "Couldn't delete right now." }, 502);
  }
  const r = await fetch(`${url}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: keyHeaders(admin) });
  if (!r.ok) return json({ error: "Couldn't delete right now. Nothing was removed." }, 502);
  return json({ ok: true });
}
