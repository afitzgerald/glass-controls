<script setup>
import { useTemplateRef, watchEffect } from "vue";

defineOptions({ inheritAttrs: false });
const props = defineProps({
  disabled: Boolean,
  label: String,
  icon: [String, Object],
});
const emit = defineEmits(["click"]);
const iconHost = useTemplateRef("iconHost");

// Legacy callers can hand over an existing SVG element.
watchEffect(() => {
  iconHost.value?.replaceChildren(props.icon);
});
</script>

<template>
  <button
    v-bind="$attrs"
    type="button"
    data-pilot-toolbar-refresh
    :disabled="disabled"
    @click="emit('click', $event)"
  >
    <slot v-if="icon || $slots.icon" name="icon">
      <span v-if="typeof icon === 'string'" style="display: contents" aria-hidden="true" v-html="icon"></span>
      <span v-else ref="iconHost" style="display: contents" aria-hidden="true"></span>
    </slot>
    <template v-else>{{ label }}</template>
  </button>
</template>
