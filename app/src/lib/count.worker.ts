import { findPatterns } from "./findings";

// Counts away from the screen, so a long journal never freezes it.
self.onmessage = (ev: MessageEvent) => { const { id, entries, chart } = ev.data; (self as any).postMessage({ id, found: findPatterns(entries, chart) }); };
