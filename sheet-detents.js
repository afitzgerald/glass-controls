import { bindSheetHandle } from "./sheet-handle.js";

// Moves a sheet between detents with its grab handle: a swipe up goes one detent larger, a swipe down one
// smaller, and a swipe down from the smallest calls onDismiss. A tap (or keyboard activation) toggles
// between the smallest and largest. The detent is written to sheet.dataset.detent for .chrome-detent-sheet.
// Returns { get, set } to read or move the detent from code.
export function bindSheetDetents(sheet, handle, {
  detents = ["medium", "large"], initial = detents[0], onChange, onDismiss, signal,
} = {}) {
  let index = Math.max(0, detents.indexOf(initial));
  const set = detent => {
    const next = detents.indexOf(detent);
    if (next < 0) return;
    const changed = next !== index;
    index = next;
    sheet.dataset.detent = detent;
    if (changed) onChange?.(detent);
  };
  sheet.dataset.detent = detents[index];
  bindSheetHandle(handle, {
    onTap: () => set(detents[index === detents.length - 1 ? 0 : detents.length - 1]),
    onSwipeUp: () => set(detents[Math.min(index + 1, detents.length - 1)]),
    onSwipeDown: () => (index === 0 ? onDismiss?.() : set(detents[index - 1])),
    signal,
  });
  return { get: () => detents[index], set };
}
