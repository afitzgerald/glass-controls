<script setup>
defineProps({
  control: { type: Object, required: true },
  bindings: { type: Object, required: true },
});
</script>

<template>
  <component :is="control" v-bind="bindings" />
</template>
