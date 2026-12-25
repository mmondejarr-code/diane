// Runs the tests with nothing but Vite and Node: npm test
import { createServer } from "vite";
process.env.TZ = "UTC"; // the same diaries everywhere
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
try { await server.ssrLoadModule("/test/when.test.ts"); await server.ssrLoadModule("/test/findings.test.ts"); } finally { await server.close(); }
