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
