<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, reactive, useTemplateRef } from "vue";
import {
  DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle,
} from "reka-ui";
import css from "./confirm-action.css?inline";

const props = defineProps({
  title: String,
  description: String,
  confirmLabel: String,
  cancelLabel: String,
  destructive: Boolean,
  alert: Boolean,
  trigger: Object,
  signal: Object,
  presentation: { type: String, default: "auto" },
  dismissOnOutside: { type: Boolean, default: undefined },
  review: Function,
  onConfirm: Function,
  content: Object,
});
const emit = defineEmits(["resolve"]);
const surface = useTemplateRef("surface");
const contentHost = useTemplateRef("contentHost");
const cancelButton = useTemplateRef("cancelButton");
const previousFocus = document.activeElement;
const origin = props.trigger ?? previousFocus;
const mobile = computed(() => props.presentation === "mobile" ||
  (props.presentation === "auto" && matchMedia("(max-width: 767px) and (pointer: coarse)").matches));
const dismissOutside = computed(() => props.dismissOnOutside ?? !mobile.value);
const state = reactive({ items: [], status: "", error: "", disabled: !!props.review, pending: false });
const listeners = new AbortController();
let settled = false;
let invalidated = false;
let observer;
let backdropTouch;

function finish(confirmed) {
  if (settled) return;
  settled = true;
  emit("resolve", confirmed);
}

function invalidate() {
  // A running onConfirm decides the result: the action may still complete.
  if (state.pending) invalidated = true;
  else finish(false);
}

function cancel() {
  if (!state.pending) finish(false);
}

function dismiss(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
  cancel();
}

function onKeyDown(event) {
  // Consume Escape before host shortcuts or the native parent see it.
  if (event.key === "Escape" && !event.isComposing) dismiss(event);
}

function focusCancel() {
  cancelButton.value?.focus({ preventScroll: true });
}

async function accept() {
  if (settled || state.disabled || state.pending) return;
  if (!props.onConfirm) {
    finish(true);
    return;
  }
  state.pending = true;
  // Keep focus inside the dialog while both actions are unavailable.
  cancelButton.value?.closest('[role="dialog"]')?.focus({ preventScroll: true });
  try {
    await props.onConfirm();
    finish(true);
  } catch (error) {
    if (settled) return;
    if (invalidated) {
      finish(false);
      return;
    }
    state.error = String(error?.message || error);
    state.disabled = true;
    state.pending = false;
    await nextTick();
    focusCancel();
  }
}

function onTouchStart(event) {
  backdropTouch = dismissOutside.value && event.touches.length === 1 && event.target.matches(".pilot-confirm-backdrop")
    ? event.changedTouches[0] : undefined;
}

function onTouchEnd(event) {
  const start = backdropTouch;
  backdropTouch = undefined;
  const end = event.changedTouches[0];
  // WebKit suppresses the backdrop click after Reka prevents pointerdown.
  if (start && end?.identifier === start.identifier &&
      Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) < 12) dismiss(event);
}

const content = {
  "aria-modal": true,
  onKeydown: event => event.stopPropagation(),
  onPointerDownOutside(event) {
    if (!event.detail.originalEvent.target?.isConnected) event.preventDefault();
  },
  onInteractOutside(event) {
    if (!dismissOutside.value || state.pending) event.preventDefault();
  },
  onOpenAutoFocus(event) {
    if (!cancelButton.value) return;
    event.preventDefault();
    focusCancel();
  },
  onCloseAutoFocus: event => event.preventDefault(),
};

onMounted(async () => {
  const root = surface.value;
  const parentDialog = root.closest("dialog");
  const options = { signal: listeners.signal };
  const capture = { ...options, capture: true };
  // Records start at observe(), so a close before mount is ignored. An `open` added
  // after mount means the dialog closed and reopened, which also cancels.
  observer = new MutationObserver(records => {
    if (!root.isConnected || (parentDialog && !parentDialog.open) ||
        records.some(record => record.attributeName === "open" && record.oldValue === null)) invalidate();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  if (parentDialog) observer.observe(parentDialog, { attributes: true, attributeFilter: ["open"], attributeOldValue: true });
  parentDialog?.addEventListener("cancel", dismiss, capture);
  props.signal?.addEventListener("abort", invalidate, options);
  window.addEventListener("keydown", onKeyDown, capture);

  // Reka's portal renders in the first update, even with Teleport disabled.
  await nextTick();
  if (settled) return;
  // The caller keeps a reference to its element and reads it after the promise resolves.
  if (props.content) contentHost.value?.append(props.content);
  if (!cancelButton.value || props.signal?.aborted || !root.isConnected || (parentDialog && !parentDialog.open)) {
    invalidate();
    return;
  }
  props.review?.(changes => { if (!settled) Object.assign(state, changes); });
});

onBeforeUnmount(() => {
  settled = true;
  observer?.disconnect();
  listeners.abort();
});

onUnmounted(() => {
  for (const element of [origin, previousFocus]) {
    if (!element?.isConnected) continue;
    element.focus?.({ preventScroll: true });
    if (document.activeElement === element) break;
  }
});
</script>

<template>
  <Teleport to="head">
    <component :is="'style'" data-pilot-confirm-style v-text="css" />
  </Teleport>
  <div ref="surface" @touchstart.passive="onTouchStart" @touchend="onTouchEnd">
    <DialogRoot open @update:open="open => { if (!open) cancel(); }">
      <DialogPortal disabled>
        <DialogOverlay class="pilot-confirm-backdrop" />
        <DialogContent :class="mobile ? 'pilot-confirm pilot-confirm-mobile' : 'pilot-confirm'" v-bind="content" :role="alert ? 'alertdialog' : 'dialog'">
          <div data-slot="header">
            <DialogTitle data-slot="title">{{ title || "Confirm action" }}</DialogTitle>
            <DialogDescription v-if="description" data-slot="description">{{ description }}</DialogDescription>
          </div>
          <div v-if="content" ref="contentHost" data-slot="content" />
          <div v-if="review || onConfirm" data-slot="body">
            <ul v-if="review && state.items.length" class="pilot-confirm-items" role="list" tabindex="0" aria-label="Items to review">
              <li v-for="({ label, detail, warning }, index) in state.items" :key="index" :data-warning="warning || undefined">
                <span>{{ label }}</span>
                <span v-if="detail" class="pilot-confirm-detail">{{ detail }}</span>
              </li>
            </ul>
            <p class="pilot-confirm-status" role="status">{{ state.pending ? "Working…" : state.status }}</p>
            <p class="pilot-confirm-alert" role="alert">{{ state.error }}</p>
          </div>
          <div data-slot="footer">
            <!-- An alert's one button is the cancel button: it takes focus and any dismissal closes it. -->
            <button
              ref="cancelButton"
              type="button"
              data-pilot-confirm-cancel
              :data-pilot-confirm-accept="alert ? '' : undefined"
              :disabled="state.pending"
              @click="cancel"
            >{{ alert ? confirmLabel || "OK" : cancelLabel || "Cancel" }}</button>
            <button
              v-if="!alert"
              type="button"
              :data-pilot-confirm-accept="destructive ? 'destructive' : ''"
              :disabled="state.pending || state.disabled"
              @click="accept"
            >{{ confirmLabel || "Confirm" }}</button>
          </div>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </div>
</template>
