import { shallowReactive } from "vue";
import { createControlApp } from "./control-app.js";
import ConfirmAction from "./ConfirmAction.vue";

export { ConfirmAction };

// The open confirmation or alert: { alert, props, done }. At most one at a time.
let active = null;

// Document order approximates top-layer order for nested modals.
const topModal = () => [...document.querySelectorAll("dialog:modal")].at(-1);

// A native modal makes the rest of the DOM inert. Mount inside its top layer.
function present({ trigger, container, signal, ...options }) {
  if (signal?.aborted) return Promise.resolve(false);
  const origin = trigger ?? document.activeElement;
  const target = container ?? origin?.closest("dialog[open]") ?? topModal() ?? document.body;
  const parentDialog = target?.closest("dialog");
  if (!target?.isConnected || (parentDialog && !parentDialog.open)) return Promise.resolve(false);

  let finish;
  const done = new Promise(resolve => {
    const root = document.createElement("div");
    const props = shallowReactive({ ...options, trigger: origin, signal, onResolve: confirmed => finish(confirmed) });
    const app = createControlApp(ConfirmAction, props);
    let mounted = false;
    let finished = false;

    finish = confirmed => {
      if (finished) return;
      finished = true;
      if (mounted) app.unmount();
      root.remove();
      active = null;
      resolve(confirmed);
    };

    active = { alert: !!options.alert, props };
    try {
      target.append(root);
      app.mount(root);
      mounted = true;
    } catch (error) {
      console.error("Could not open confirmation dialog", error);
      finish(false);
    }
  });
  if (active) active.done = done;
  return done;
}

export async function confirmAction(options) {
  if (active) return false;
  return present(options);
}

// One-button alert. A second alert replaces the open one's title and message; an alert asked
// for while a confirmation is open waits for it to close. Resolves when the alert closes.
export async function alertAction({ title, message, okLabel = "OK", ...options }) {
  const text = { title, description: message, confirmLabel: okLabel };
  while (active && !active.alert) await active.done;
  if (active) {
    Object.assign(active.props, text);
    await active.done;
    return;
  }
  await present({ ...options, ...text, alert: true });
}
