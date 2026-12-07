<script setup>
import { computed, onMounted, onUnmounted, useTemplateRef, watch } from "vue";
import { DropdownMenuRoot } from "reka-ui";
import MenuItems from "./MenuItems.vue";
import css from "./menu.css?inline";

const props = defineProps({
  request: Object, // label, grouped items, live anchor function, and placement options
  trackBounds: Boolean,
});
const emit = defineEmits(["close", "bounds-change"]);
const portal = useTemplateRef("portal");

function flattenGroups(groups) {
  return groups.flatMap((group, index) => [
    ...(index ? [{ type: "separator" }] : []),
    ...group.map(item => item.children ? { ...item, children: flattenGroups(item.children) } : item),
  ]);
}

function close(restore = false, request = props.request) {
  if (request && props.request === request) emit("close", restore, request);
}

const menuKey = computed(() => Symbol(props.request?.label));
const items = computed(() => props.request && flattenGroups(props.request.items));
const content = computed(() => {
  const request = props.request;
  if (!request) return undefined;
  return {
    reference: { getBoundingClientRect: request.anchor },
    sideOffset: 0,
    align: request.align ?? "start",
    collisionPadding: request.collisionPadding ?? 4,
    loop: true,
    updatePositionStrategy: "always",
    onOpenAutoFocus(event) {
      if (!request.keyboard) return;
      const first = event.target.querySelector("[role=menuitem]:not([data-disabled])");
      if (!first) return;
      event.preventDefault();
      first.focus({ preventScroll: true });
    },
    onEscapeKeyDown: () => close(true, request),
    onCloseAutoFocus: event => event.preventDefault(),
  };
});
const updateOpen = computed(() => {
  const request = props.request;
  return value => { if (!value) close(false, request); };
});

// Native content underneath the webview needs the bounds of every visible panel.
watch([() => props.request, () => props.trackBounds, portal], ([request, track, target], _, onCleanup) => {
  if (!request || !track || !target) return;
  let frame;
  let last;
  function measure() {
    const bounds = [...target.querySelectorAll(".pilot-row-menu")]
      .map(panel => ({
        ...panel.getBoundingClientRect().toJSON(),
        cornerRadius: parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0,
      }))
      .filter(rect => rect.width && rect.height && rect.bottom > 0 && rect.right > 0 &&
        rect.left < innerWidth && rect.top < innerHeight);
    const signature = JSON.stringify([innerWidth, innerHeight, bounds]);
    frame = requestAnimationFrame(measure);
    if (last !== signature) emit("bounds-change", bounds, request);
    last = signature;
  }
  frame = requestAnimationFrame(measure);
  onCleanup(() => {
    cancelAnimationFrame(frame);
    emit("bounds-change", [], request);
  });
}, { flush: "post" });

function onTab(event) {
  if (!event.defaultPrevented) close(true);
}

function onEscape(event) {
  const target = portal.value;
  if (event.key !== "Escape" || event.defaultPrevented || !props.request || !target) return;
  const focused = document.activeElement;
  if (focused !== document.body && !target.contains(focused)) return;
  event.preventDefault();
  event.stopPropagation();
  // A pointer-open submenu need not have focus. Send the backward key to the
  // deepest submenu so Reka closes that level and restores its trigger.
  const submenu = [...target.querySelectorAll('.pilot-row-menu[aria-labelledby][data-state="open"]')].at(-1);
  if (!submenu) {
    close(true);
    return;
  }
  submenu.dispatchEvent(new KeyboardEvent("keydown", {
    key: submenu.dir === "rtl" ? "ArrowRight" : "ArrowLeft", bubbles: true, cancelable: true,
  }));
}

function onBlur() {
  close();
}

onMounted(() => {
  window.addEventListener("keydown", onEscape, true);
  window.addEventListener("blur", onBlur);
});
onUnmounted(() => {
  window.removeEventListener("keydown", onEscape, true);
  window.removeEventListener("blur", onBlur);
});
</script>

<template>
  <Teleport to="head">
    <component :is="'style'" v-text="css" />
  </Teleport>
  <Teleport to="body">
    <div ref="portal" @keydown.tab="onTab"></div>
  </Teleport>
  <DropdownMenuRoot v-if="request && portal" :key="menuKey" open :modal="false" @update:open="updateOpen">
    <MenuItems
      :items="items" :label="request.label" :portal="portal" :content="content" content-class="pilot-row-menu"
    />
  </DropdownMenuRoot>
</template>
