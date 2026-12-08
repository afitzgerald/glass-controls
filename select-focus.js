// WebKit counts a <select> picked with the mouse as :focus-visible, so its focus ring stays after
// the pick, and a save that refocuses the field brings it back. This marks a select the pointer
// pressed with data-pointer; draw select rings with :focus-visible:not([data-pointer]). A key
// press clears the mark (Tab into a select fires keyup on it), so keyboard users keep the ring.
// Returns a function that removes the listeners.
export function markPointerSelects(root = document) {
  const mark = on => event => {
    if (event.target instanceof HTMLSelectElement) event.target.toggleAttribute("data-pointer", on);
  };
  const listeners = [["pointerdown", mark(true)], ["keydown", mark(false)], ["keyup", mark(false)]];
  for (const [type, listener] of listeners) root.addEventListener(type, listener, true);
  return () => { for (const [type, listener] of listeners) root.removeEventListener(type, listener, true); };
}

// Touch-first platforms: a tap focuses a control, and WebKit can draw its focus ring as if a
// key had. This keeps <html class="touch-input"> while input is touch or pen: it starts set,
// a touch or pen press sets it, and a mouse press or Tab clears it (Tab, not any key: on-screen
// keyboards send keydown while typing). Hide rings with .touch-input selectors. Call it only on
// touch-first platforms. Returns a function that removes the listeners and the class.
export function markTouchInput(root = document.documentElement) {
  const onPointer = event => root.classList.toggle("touch-input", event.pointerType !== "mouse");
  const onKey = event => { if (event.key === "Tab") root.classList.remove("touch-input"); };
  root.classList.add("touch-input");
  addEventListener("pointerdown", onPointer, true);
  addEventListener("keydown", onKey, true);
  return () => {
    removeEventListener("pointerdown", onPointer, true);
    removeEventListener("keydown", onKey, true);
    root.classList.remove("touch-input");
  };
}
