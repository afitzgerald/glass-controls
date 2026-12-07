// The "Reduce transparency" preference. It lives in localStorage, which every window of an origin
// shares, so another window's change arrives as a `storage` event. Pair it with chrome-boot.js,
// which applies the saved value before first paint.
export function chromePreference(key) {
  let memory = false; // used while storage is unavailable
  const get = () => {
    try { return localStorage.getItem(key) === "1"; } catch { return memory; }
  };
  const apply = (on = get()) => {
    if (on) document.documentElement.dataset.chrome = "solid";
    else delete document.documentElement.dataset.chrome;
  };
  const set = on => {
    memory = !!on;
    try { on ? localStorage.setItem(key, "1") : localStorage.removeItem(key); } catch { /* keep memory */ }
    apply(memory);
  };
  addEventListener("storage", event => {
    if (event.key === key || event.key === null) apply();
  });
  return { get, set, apply };
}
