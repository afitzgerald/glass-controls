// A compact sidebar (data-compact on a .chrome-sidebar, see sidebar.css) opens the full sidebar
// over the content beside it while a mouse rests on it: sets data-shelf after `delay` ms, and
// clears it `delay` ms after the pointer leaves. Touch and pen have no hover, so they never open it.
// Escape inside the open shelf closes it. The layout never moves: the column keeps its compact width.
// `delay` is a number or a function, read on each move, so a hover-delay setting applies at once.
// `enabled()` is checked on each entry (default: the sidebar has data-compact); `onChange(open)`
// reports each change. Returns `close`, which closes it at once (call it when the sidebar expands).
//
// Two optional behaviours for a compact strip only a few points wide:
// - `hold()`: while it returns true (a row's context menu is open, say) a pointer that leaves the sidebar
//   does not close the shelf. It closes at the first mouse move outside once `hold()` is false again.
// - `edge`: `{ reach, side }` opens the shelf at once, ignoring `delay`, when a mouse leaves the window across the
//   sidebar's edge or heads towards the edge within `reach` px of it (default `--chrome-sidebar-shelf-width`).
//   `side()` is "start" or "end" (default: `data-side`). A held button (a drag) never opens it. A shelf opened
//   this way closes at the first mouse move outside the sidebar, since the pointer never entered it.
export function bindSidebarShelf(sidebar, {
  delay = 150, enabled = () => sidebar.hasAttribute("data-compact"), onChange, signal, hold, edge,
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

  let held = false, byEdge = false;
  if (hold) sidebar.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse" || !hold()) return;
    held = true;
    event.stopImmediatePropagation(); // before the leave handler above, which would close the shelf
  }, { capture: true, signal });
  if (hold || edge) {
    const doc = sidebar.ownerDocument;
    const end = () => (edge.side?.() ?? sidebar.dataset.side ?? "start") === "end";
    const reach = () => {
      const value = typeof edge.reach === "function" ? edge.reach() : edge.reach;
      return value ?? (parseFloat(getComputedStyle(sidebar).getPropertyValue("--chrome-sidebar-shelf-width")) || 240);
    };
    const open = () => { byEdge = true; clearTimeout(timer); set(true); };
    const canOpen = () => enabled() && !sidebar.hasAttribute("data-shelf");
    doc.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse") return;
      if (held) {
        if (hold()) return;
        held = false;
        if (!sidebar.contains(event.target)) set(false);
        return;
      }
      if (byEdge) {
        if (!sidebar.hasAttribute("data-shelf")) byEdge = false;
        else if (!sidebar.contains(event.target) && !hold?.()) { byEdge = false; set(false); }
        return;
      }
      if (!edge || event.buttons || !canOpen()) return;
      const away = end();
      const toward = away ? event.movementX > 2 : event.movementX < -2;
      const near = away ? event.clientX >= doc.defaultView.innerWidth - reach() : event.clientX <= reach();
      if (toward && near) open();
    }, { signal });
    if (edge) doc.documentElement.addEventListener("mouseleave", event => {
      const view = doc.defaultView;
      const crossed = end() ? event.clientX >= view.innerWidth - 4 : event.clientX <= 4;
      if (crossed && canOpen()) open();
    }, { signal });
  }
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
