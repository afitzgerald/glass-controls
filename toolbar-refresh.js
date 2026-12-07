import { createControlApp } from "./control-app.js";
import ToolbarRefresh from "./ToolbarRefresh.vue";

export { ToolbarRefresh };

export function mountToolbarRefresh(slot, options) {
  const restoreFocus = slot === document.activeElement;
  slot.style.display = "contents";
  const app = createControlApp(ToolbarRefresh, options);
  app.mount(slot);
  const button = slot.querySelector("button[data-pilot-toolbar-refresh]");
  if (!button) {
    app.unmount();
    throw new Error("Could not mount the toolbar refresh button");
  }
  if (restoreFocus) button.focus({ preventScroll: true });
  return button;
}
