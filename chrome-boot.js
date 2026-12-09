// Classic script for <head>, before the CSS: applies the "Reduce transparency" preference before first
// paint and when another window changes it. Usage:
//   <script src="chrome-boot.js" data-key="app.solidChrome" data-fallback="solid" data-fallback-platforms="Linux">
// The key, fallback and platforms must match the ones given to chromePreference(). data-fallback is the
// level used when nothing is saved ("default", "tinted" or "solid"); data-fallback-platforms limits it to
// user agents containing one of the space-separated words (Android never counts as Linux).
(() => {
  const { key, fallback = "default", fallbackPlatforms = "" } = document.currentScript.dataset;
  const ua = navigator.userAgent;
  const words = fallbackPlatforms.split(" ").filter(Boolean);
  const applies = !words.length || words.some(word => ua.includes(word) && !(word === "Linux" && ua.includes("Android")));
  const levels = { 1: "solid", tinted: "tinted", 0: "default" };
  const apply = () => {
    let level = applies ? fallback : "default";
    try { level = levels[localStorage.getItem(key)] ?? level; } catch { /* Storage can be unavailable. */ }
    if (level === "default") delete document.documentElement.dataset.chrome;
    else document.documentElement.dataset.chrome = level;
  };
  apply();
  addEventListener("storage", event => { if (event.key === key || event.key === null) apply(); });
})();
