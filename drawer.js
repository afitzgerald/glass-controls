// Close a dialog the way a dismissal does: a cancelable "cancel" event first, so a sheet that
// refuses to close mid-save (preventDefault in oncancel) stays open.
export function dismissDialog(dialog) {
  const cancel = new Event("cancel", { cancelable: true });
  dialog.dispatchEvent(cancel);
  if (!cancel.defaultPrevented && dialog.open) dialog.close();
}

function scrolledDown(element, dialog) {
  for (let node = element; node && node !== dialog.parentNode; node = node.parentNode) {
    if (node.scrollTop > 0) return true;
  }
  return false;
}

// An iOS-style bottom sheet: a drag down from the top strip, or a tap on the dimmed backdrop,
// dismisses the dialog through dismissDialog. Only the top `dragArea` pixels start a drag, so lists
// and controls keep their own touches, and content scrolled down scrolls back up first.
export function bindDrawer(dialog, { dragArea = 72, distance = 120, signal } = {}) {
  const options = { signal };
  dialog.addEventListener("close", () => { dialog.style.translate = ""; }, options);
  // The backdrop is part of the dialog for hit testing; outside its box means the dimmed area.
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientY < box.top || event.clientX < box.left || event.clientX > box.right) dismissDialog(dialog);
  }, options);
  let drag = null;
  dialog.addEventListener("touchstart", event => {
    const touch = event.touches[0];
    drag = event.touches.length === 1 && touch.clientY - dialog.getBoundingClientRect().top < dragArea &&
      !event.target.closest("button, input, select, textarea, a") && !scrolledDown(event.target, dialog)
      ? { id: touch.identifier, y: touch.clientY, time: event.timeStamp, dy: 0 } : null;
  }, { passive: true, signal });
  dialog.addEventListener("touchmove", event => {
    const touch = event.touches[0];
    if (!drag || touch.identifier !== drag.id) return;
    // A swipe that starts upward scrolls the sheet's content; only a downward one drags.
    if (!drag.moved && touch.clientY < drag.y) { drag = null; return; }
    drag.moved = true;
    drag.dy = Math.max(0, touch.clientY - drag.y);
    dialog.style.transition = "none";
    dialog.style.translate = `0 ${drag.dy}px`;
    if (event.cancelable) event.preventDefault();
  }, { passive: false, signal });
  const end = event => {
    if (!drag) return;
    const { dy, time } = drag;
    drag = null;
    dialog.style.transition = "";
    const fast = dy > 40 && dy / Math.max(1, event.timeStamp - time) > 0.6;
    if (dy > distance || fast) dismissDialog(dialog);
    if (dialog.open) dialog.style.translate = "";
  };
  dialog.addEventListener("touchend", end, options);
  dialog.addEventListener("touchcancel", end, options);
}
