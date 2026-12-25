import { createRoot } from "react-dom/client";
import App from "./App";
import Oops from "./components/Oops";
import "./styles.css";
import "./lib/theme";

// Keeps the app itself on the phone, so it opens without a connection. Never the entries: those are not its business.
if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

// A tapped reminder takes an app that is already open to the right place.
navigator.serviceWorker?.addEventListener("message", (ev) => { if (/^#(lucid|dream)$/.test(ev.data?.go)) location.hash = ev.data.go; });

createRoot(document.getElementById("root")!).render(<Oops><App /></Oops>);
