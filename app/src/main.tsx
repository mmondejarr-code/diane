import { createRoot } from "react-dom/client";
import App from "./App";
import Oops from "./components/Oops";
import "./styles.css";
import "./lib/theme";

// Keeps the app itself on the phone, so it opens without a connection. Never the entries: those are not its business.
if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));

createRoot(document.getElementById("root")!).render(<Oops><App /></Oops>);
