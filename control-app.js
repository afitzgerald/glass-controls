import { createApp } from "vue";
import PilotControlRoot from "./PilotControlRoot.vue";

// The root keeps the bindings reactive for the control it mounts.
export function createControlApp(control, bindings) {
  return createApp(PilotControlRoot, { control, bindings });
}
