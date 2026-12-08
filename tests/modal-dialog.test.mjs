import assert from "node:assert/strict";
import test from "node:test";
import { vModalDialog } from "../modal-dialog.js";

test("v-modal-dialog opens a connected closed dialog on mount and on every update", () => {
  const dialog = { isConnected: true, open: false, opens: 0, showModal() { this.open = true; this.opens++; } };
  vModalDialog.mounted(dialog);
  vModalDialog.updated(dialog);
  assert.equal(dialog.opens, 1);
  dialog.open = false;
  vModalDialog.updated(dialog);
  assert.equal(dialog.opens, 2);
  const detached = { ...dialog, isConnected: false, open: false };
  vModalDialog.mounted(detached);
  assert.equal(detached.open, false);
});
