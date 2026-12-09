// The "Reduce transparency" preference. It lives in localStorage, which every window of an origin
// shares, so another window's change arrives as a `storage` event. Pair it with chrome-boot.js,
// which applies the saved value before first paint.
//
// Levels: "default" (glass), "tinted" (nearly opaque fills, blur kept) and "solid". Stored values:
// "1" solid, "tinted", "0" default; nothing stored means the fallback level.
// `fallback` and `fallbackPlatforms` must match the boot script's data-fallback and
// data-fallback-platforms: the fallback applies only where navigator.userAgent contains one of the
// platform words (Android never counts as Linux). No platforms means everywhere.
const LEVELS = { 1: "solid", tinted: "tinted", 0: "default" };

export function chromePreference(key, { fallback = "default", fallbackPlatforms = [] } = {}) {
  const ua = navigator.userAgent;
  const applies = !fallbackPlatforms.length ||
    fallbackPlatforms.some(word => ua.includes(word) && !(word === "Linux" && ua.includes("Android")));
  const base = applies ? fallback : "default";
  let memory; // used while storage is unavailable
  const level = () => {
    try { return LEVELS[localStorage.getItem(key)] ?? base; } catch { return memory ?? base; }
  };
  const apply = (current = level()) => {
    if (current === "default") delete document.documentElement.dataset.chrome;
    else document.documentElement.dataset.chrome = current;
  };
  const setLevel = next => {
    memory = next in { default: 1, tinted: 1, solid: 1 } ? next : "default";
    const stored = { default: "0", tinted: "tinted", solid: "1" }[memory];
    try { localStorage.setItem(key, stored); } catch { /* keep memory */ }
    apply(memory);
  };
  addEventListener("storage", event => {
    if (event.key === key || event.key === null) apply();
  });
  return {
    get: () => level() === "solid",
    set: on => setLevel(on ? "solid" : "default"),
    level,
    setLevel,
    apply,
  };
}
