// Light, dark, or automatic: dark from 8 pm to 7 am. The choice is kept on this device.
export type Theme = "auto" | "light" | "dark";
export const theme = (): Theme => (localStorage.getItem("diane:theme") as Theme | null) ?? "auto";
const isDark = () => { const t = theme(), h = new Date().getHours(); return t === "dark" || (t === "auto" && (h >= 20 || h < 7)); };
export function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#120D0A" : "#F2E9D8");
}
export function setTheme(t: Theme) { localStorage.setItem("diane:theme", t); applyTheme(); }
applyTheme();
setInterval(applyTheme, 60_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) applyTheme(); });
