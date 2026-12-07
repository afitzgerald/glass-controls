// Classic script for <head>, before the CSS: applies the "Reduce transparency" preference before first
// paint and when another window changes it. Usage: <script src="chrome-boot.js" data-key="app.solidChrome">
// The key must match the one given to chromePreference().
(() => {
  const key = document.currentScript.dataset.key;
  const apply = () => {
    let on = false;
    try { on = localStorage.getItem(key) === "1"; } catch { /* Storage can be unavailable. */ }
    if (on) document.documentElement.dataset.chrome = "solid";
    else delete document.documentElement.dataset.chrome;
  };
  apply();
  addEventListener("storage", event => { if (event.key === key || event.key === null) apply(); });
})();
