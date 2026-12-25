import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// In local dev, serve /api/* from the same files Vercel deploys as functions.
const devApi = (): Plugin => ({
  name: "dev-api",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const m = req.url?.match(/^\/api\/(\w+)/);
      if (!m) return next();
      const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`);
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const request = new Request(`http://localhost${req.url}`, {
        method: req.method,
        headers: req.headers as Record<string, string>,
        body: req.method === "GET" ? undefined : Buffer.concat(chunks),
      });
      const response: Response = await mod.POST(request);
      res.statusCode = response.status;
      response.headers.forEach((v, k) => res.setHeader(k, v));
      if (response.body) for await (const part of response.body) res.write(part); // as it comes: her replies are streamed
      res.end();
    });
  },
});

export default defineConfig(({ mode }) => {
  // Server-side keys from .env for the local /api functions (Vercel sets them in production).
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return { plugins: [react(), devApi()] };
});
