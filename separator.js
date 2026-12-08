const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const read = value => typeof value === "function" ? value() : value;

// A focusable role="separator" that resizes a pane. Pointer capture keeps the drag going when the
// pointer outruns the narrow handle, and a press focuses the handle for the keys. Arrows step
// (Shift for a bigger step), Home and End jump to the bounds, and Enter or a double-click resets.
// A cancelled pointer (pointercancel) reports `cancelled`, so the app can put back what it had. The app owns the size: `get` reads it and `set`
// writes it, already clamped. `direction: -1` mirrors the drag and arrows for a pane on the right.
// Returns `sync`, which refreshes the ARIA values; call it when the layout changes.
export function bindSeparator(handle, {
  get, set, min = 0, max = Infinity, axis = "x", direction = 1, reset,
  step = 10, bigStep = 40, valueText, onStart, onEnd, signal,
}) {
  const options = { signal };
  const vertical = axis === "y";
  const position = event => vertical ? event.clientY : event.clientX;
  const bounds = () => {
    const low = read(min);
    return [low, Math.max(low, read(max))];
  };
  let drag;

  function sync() {
    const [low, high] = bounds();
    const value = Math.round(clamp(get(), low, high));
    handle.setAttribute("aria-valuemin", String(low));
    handle.setAttribute("aria-valuemax", String(high));
    handle.setAttribute("aria-valuenow", String(value));
    if (valueText) handle.setAttribute("aria-valuetext", valueText(value));
  }

  function resize(value) {
    set(clamp(value, ...bounds()));
    sync();
  }

  function finish(cancelled) {
    if (!drag) return;
    drag = undefined;
    handle.classList.remove("resizing");
    onEnd?.(cancelled);
    sync();
  }

  handle.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    drag = { pointer: event.pointerId, start: position(event), size: get() };
    handle.setPointerCapture(event.pointerId);
    // preventDefault above also stops the browser's own focus.
    handle.focus({ preventScroll: true });
    handle.classList.add("resizing");
    onStart?.();
  }, options);
  handle.addEventListener("pointermove", event => {
    if (drag?.pointer === event.pointerId) resize(drag.size + (position(event) - drag.start) * read(direction));
  }, options);
  handle.addEventListener("pointerup", event => { if (drag?.pointer === event.pointerId) finish(false); }, options);
  handle.addEventListener("pointercancel", event => { if (drag?.pointer === event.pointerId) finish(true); }, options);
  handle.addEventListener("lostpointercapture", () => finish(false), options);
  if (reset) handle.addEventListener("dblclick", () => { reset(); sync(); }, options);
  handle.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    const [low, high] = bounds();
    const delta = (event.shiftKey ? bigStep : step) * read(direction);
    const current = get();
    switch (event.key) {
      case vertical ? "ArrowUp" : "ArrowLeft": resize(current - delta); break;
      case vertical ? "ArrowDown" : "ArrowRight": resize(current + delta); break;
      case "Home": resize(low); break;
      case "End": resize(high); break;
      case "Enter": if (!reset) return; reset(); sync(); break;
      default: return;
    }
    event.preventDefault();
  }, options);
  sync();
  return sync;
}
