// A compact sidebar (data-compact on a .chrome-sidebar, see sidebar.css) opens the full sidebar
// over the content beside it while a mouse rests on it: sets data-shelf after `delay` ms, and
// clears it `delay` ms after the pointer leaves. Touch and pen have no hover, so they never open it.
// Escape inside the open shelf closes it. The layout never moves: the column keeps its compact width.
// `delay` is a number or a function, read on each move, so a hover-delay setting applies at once.
// `enabled()` is checked on each entry (default: the sidebar has data-compact); `onChange(open)`
// reports each change. Returns `close`, which closes it at once (call it when the sidebar expands).
export function bindSidebarShelf(sidebar, {
  delay = 150, enabled = () => sidebar.hasAttribute("data-compact"), onChange, signal,
} = {}) {
  let timer;
  const set = open => {
    clearTimeout(timer);
    if (open === sidebar.hasAttribute("data-shelf")) return;
    sidebar.toggleAttribute("data-shelf", open);
    onChange?.(open);
  };
  const schedule = open => {
    clearTimeout(timer);
    timer = setTimeout(() => set(open && enabled()), typeof delay === "function" ? delay() : delay);
  };
  const options = { signal };
  sidebar.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse" && enabled()) schedule(true);
  }, options);
  sidebar.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse") schedule(false);
  }, options);
  sidebar.addEventListener("keydown", event => {
    if (event.key === "Escape" && sidebar.hasAttribute("data-shelf")) set(false);
  }, options);
  signal?.addEventListener("abort", () => clearTimeout(timer));
  return () => set(false);
}

// bindSidebarShelf plus the compact state: `compact()` says whether the sidebar is collapsed, and `sync()`
// sets data-compact from it, closing the shelf when the sidebar expands or `enabled()` turns false.
// Call `sync()` whenever either changes (a Vue `watch`, or after a store write); it runs once now.
// `enabled()` adds your own condition (a setting, focus mode) to "is compact". Takes the same
// `delay`, `onChange` and `signal` as bindSidebarShelf. Returns `{ sync, close }`.
export function bindCompactSidebar(sidebar, { compact, enabled = () => true, ...options }) {
  const close = bindSidebarShelf(sidebar, { ...options, enabled: () => sidebar.hasAttribute("data-compact") && enabled() });
  const sync = () => {
    const on = !!compact();
    sidebar.toggleAttribute("data-compact", on);
    if (!on || !enabled()) close();
  };
  sync();
  return { sync, close };
}
