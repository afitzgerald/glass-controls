import { shallowReactive } from "vue";
import { createControlApp } from "./control-app.js";
import RowMenu from "./RowMenu.vue";

export { RowMenu };
export { ConfirmAction, alertAction, confirmAction } from "./confirm-action.js";
export { PhoneRowMenu, mountPhoneRowMenu } from "./phone-row-menu.js";
export { chromePreference } from "./chrome-pref.js";
export { ToolbarRefresh, mountToolbarRefresh } from "./toolbar-refresh.js";
export { markPointerSelects, markTouchInput } from "./select-focus.js";
export { bindSheetHandle } from "./sheet-handle.js";
export { vModalDialog } from "./modal-dialog.js";
export { bindSeparator } from "./separator.js";
export { bindDrawer, dismissDialog } from "./drawer.js";
export { installAndroidBack } from "./android-back.js";
export { bindPullRefresh } from "./pull-refresh.js";
export { interceptSelects, selectChoices } from "./select-sheet.js";
export { installStatusBarTap } from "./status-bar-tap.js";
export { bindSheetDetents } from "./sheet-detents.js";
export { bindTabBarMinimize } from "./tab-bar.js";
export { bindSidebarShelf, bindCompactSidebar } from "./sidebar-shelf.js";

export function createRowMenu() {
  const root = document.createElement("div");
  document.body.append(root);

  const bindings = shallowReactive({
    request: null,
    trackBounds: false,
    onClose(restore, request) {
      if (bindings.request === request) close(restore);
    },
    onBoundsChange(bounds, request) {
      if (bindings.request === request) request.onBounds?.(bounds);
    },
  });
  createControlApp(RowMenu, bindings).mount(root);

  function close(restore = false) {
    const prior = bindings.request;
    if (!prior) return;
    bindings.request = null;
    bindings.trackBounds = false;
    prior.onBounds?.([]);
    prior.onClose(restore);
  }

  function open(options) {
    close();
    bindings.trackBounds = !!options.onBounds;
    bindings.request = { ...options };
  }

  return { open, close };
}
