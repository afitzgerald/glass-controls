import { dismissDialog } from "./drawer.js";

// Android's activity asks `window[bridge]()` before it lets Back reach the WebView history. An open
// menu or popover closes first, the way Escape closes it. Otherwise Back dismisses the top modal
// dialog through dismissDialog. Returns false when nothing is open, or when `skip(dialog)` says the
// app handles that dialog's Back itself (for example through a history entry).
export function installAndroidBack(bridge, { skip = () => false } = {}) {
  window[bridge] = () => {
    const menu = [...document.querySelectorAll(".pilot-row-menu, :popover-open")].pop();
    if (menu) {
      // The row menus close on Escape and put focus back on their trigger.
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      if (menu.matches(":popover-open")) menu.hidePopover();
      return true;
    }
    const dialog = [...document.querySelectorAll("dialog[open]:modal")].pop();
    if (!dialog || skip(dialog)) return false;
    dismissDialog(dialog);
    return true;
  };
  return () => { delete window[bridge]; };
}
