import { createControlApp } from "./control-app.js";
import ConfirmAction from "./ConfirmAction.vue";

export { ConfirmAction };

let confirmationOpen = false;

// A native modal makes the rest of the DOM inert. Mount inside its top layer.
export async function confirmAction({ trigger, container, signal, ...options }) {
  if (confirmationOpen || signal?.aborted) return false;
  const origin = trigger ?? document.activeElement;
  const target = container ?? origin?.closest("dialog[open]") ?? document.body;
  const parentDialog = target?.closest("dialog");
  if (!target?.isConnected || (parentDialog && !parentDialog.open)) return false;

  return new Promise(resolve => {
    const root = document.createElement("div");
    const app = createControlApp(ConfirmAction, { ...options, trigger: origin, signal, onResolve: finish });
    let mounted = false;
    let finished = false;

    function finish(confirmed) {
      if (finished) return;
      finished = true;
      if (mounted) app.unmount();
      root.remove();
      confirmationOpen = false;
      resolve(confirmed);
    }

    confirmationOpen = true;
    try {
      target.append(root);
      app.mount(root);
      mounted = true;
    } catch (error) {
      console.error("Could not open confirmation dialog", error);
      finish(false);
    }
  });
}
