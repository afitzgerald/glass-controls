import { createControlApp } from "./control-app.js";
import PhoneRowMenu from "./PhoneRowMenu.vue";

export { PhoneRowMenu };

export function mountPhoneRowMenu(host, { label, items, onReady, onClose }) {
  const root = document.createElement("div");
  host.append(root);
  const app = createControlApp(PhoneRowMenu, {
    anchor: host,
    label,
    items,
    onReady: () => onReady(),
    onClose,
  });
  app.mount(root);
  return () => {
    app.unmount();
    root.remove();
  };
}
