import { shallowReactive } from "vue";
import { createControlApp } from "./control-app.js";
import RowMenu from "./RowMenu.vue";

export { RowMenu };
export { ConfirmAction, confirmAction } from "./confirm-action.js";
export { PhoneRowMenu, mountPhoneRowMenu } from "./phone-row-menu.js";
export { chromePreference } from "./chrome-pref.js";
export { ToolbarRefresh, mountToolbarRefresh } from "./toolbar-refresh.js";
export { markPointerSelects } from "./select-focus.js";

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
