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
