import { Component, type ReactNode } from "react";
import { t } from "../lib/i18n";

// If a screen breaks, say so and offer the way back, instead of a blank page. Nothing saved is touched.
export default class Oops extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="page trouble">
        <h1>{t("The mirror cracked.", "Se rompió el espejo.")}</h1>
        <p>{t("Not seven years, just this screen. Your entries are safe.", "No son siete años, es solo esta pantalla. Tus entradas están a salvo.")}</p>
        <button className="btn" onClick={() => { history.replaceState(null, "", location.pathname); location.reload(); }}>{t("Start over", "Volver a empezar")}</button>
      </main>
    );
  }
}
