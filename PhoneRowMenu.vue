<script setup>
import { computed } from "vue";
import { DropdownMenuRoot } from "reka-ui";
import MenuItems from "./MenuItems.vue";

const props = defineProps({
  anchor: { type: Object, required: true },
  label: { type: String, required: true },
  items: { type: Array, required: true },
});
const emit = defineEmits(["ready", "close"]);

function onOpenAutoFocus(event) {
  event.preventDefault();
  const panel = event.target;
  if (!panel.isConnected) return;
  // The host positions the lifted row and menu together before focus moves.
  emit("ready", panel);
  if (panel.isConnected) panel.querySelector("[role=menuitem]")?.focus({ preventScroll: true });
}

const content = computed(() => ({
  reference: props.anchor,
  sideOffset: 8,
  collisionPadding: 8,
  loop: true,
  onOpenAutoFocus,
  // The host owns its scrim and the opener's focus.
  onInteractOutside: event => event.preventDefault(),
  onCloseAutoFocus: event => event.preventDefault(),
}));
</script>

<template>
  <div class="phone-row-menu-pilot">
    <DropdownMenuRoot open :modal="false" @update:open="open => { if (!open) emit('close'); }">
      <MenuItems :items="items" :label="label" :portal="false" :content="content" glyphs />
    </DropdownMenuRoot>
  </div>
</template>
