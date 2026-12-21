import { json, isAdmin, admin, why } from "./_shared.js";

// Diane's library, admin only. Text is extracted on the admin's device; the server stores passages.
// Any error, anywhere in the handler, comes back as a readable message instead of a bare 500.
export const POST = (req: Request) => handle(req).catch((e) => { console.error(e); return json({ error: `Diane hit a server error (${why(e)})` }, 500); });

async function handle(req: Request) {
  const body = (await req.json().catch(() => ({}))) as any;
  const ok = await isAdmin(req);
  if (body.action === "whoami") return json({ admin: ok });
  if (!ok) return json({ error: "Only an admin can open the library." }, 403);
  try {
    switch (body.action) {
      case "list":
        return json({ sources: await admin("library_sources?select=*&order=created_at.desc") });
      case "add_source": {
        const { title, author, edition, origin, license, license_holder, terms } = body.source ?? {};
        if (!title || !["public_domain", "licensed", "own_notes"].includes(license)) return json({ error: "A title and a license are required." }, 400);
        const [row] = await admin("library_sources", { method: "POST", body: JSON.stringify({ title, author, edition, origin, license, license_holder, terms }) });
        return json({ source: row });
      }
      case "add_passages": {
        const rows = (body.passages ?? []).map((p: any) => ({ source_id: body.source_id, idx: p.idx, page: p.page ?? null, text: String(p.text) }));
        await admin("library_passages", { method: "POST", body: JSON.stringify(rows), headers: { prefer: "return=minimal" } });
        if (body.total) await admin(`library_sources?id=eq.${encodeURIComponent(body.source_id)}`, { method: "PATCH", body: JSON.stringify({ passages: body.total }), headers: { prefer: "return=minimal" } });
        return json({ ok: true });
      }
      case "delete":
        await admin(`library_sources?id=eq.${encodeURIComponent(body.id)}`, { method: "DELETE", headers: { prefer: "return=minimal" } });
        return json({ ok: true });
      default:
        return json({ error: "Unknown action." }, 400);
    }
  } catch (e: any) {
    return json({ error: e.message ?? "The library couldn't do that." }, 502);
  }
}
