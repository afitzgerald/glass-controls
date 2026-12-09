import { readFile } from "node:fs/promises";
import { expect, test as base } from "@playwright/test";

const origin = "http://shared-controls.test";
const [fixture, bundle, tokens, boot] = await Promise.all([
  readFile(new URL("./fixture.html", import.meta.url)),
  readFile(new URL("../.contract-build/menu.js", import.meta.url)),
  readFile(new URL("../tokens.css", import.meta.url)),
  readFile(new URL("../chrome-boot.js", import.meta.url)),
]);

const test = base.extend({
  fixture: [async ({ page, context }, use) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    await context.route("**/*", route => {
      switch (route.request().url()) {
        case `${origin}/`:
          return route.fulfill({ contentType: "text/html", body: fixture });
        case `${origin}/menu.js`:
          return route.fulfill({ contentType: "application/javascript", body: bundle });
        case `${origin}/favicon.ico`:
          return route.fulfill({ status: 204 });
        case `${origin}/chrome-boot.js`:
          return route.fulfill({ contentType: "application/javascript", body: boot });
        case `${origin}/tokens.css`:
          return route.fulfill({ contentType: "text/css", body: tokens });
        default:
          errors.push(`Unexpected request: ${route.request().url()}`);
          return route.abort();
      }
    });
    await page.goto(origin);
    await page.waitForFunction(() => typeof window.mountRefresh === "function");
    await use();
    expect(errors, "browser console.error and uncaught page errors").toEqual([]);
  }, { auto: true }],
});

const eventLog = (page, key) => expect.poll(() => page.evaluate(key => window.events[key], key));
const rowButton = page => page.getByRole("button", { name: "Session actions" });
const rootMenu = page => page.getByRole("menu", { name: "Session actions" });

test("mouse-open submenu Escape closes one level, then restores the opener", async ({ page }) => {
  const row = rowButton(page);
  const menu = rootMenu(page);
  await row.click({ button: "right" });
  const move = menu.getByRole("menuitem", { name: "Move to" });
  await move.hover();
  const archive = page.getByRole("menuitem", { name: "Archive" });
  await expect(archive).toBeVisible();
  // Keep this on the pointer-open path rather than focusing the submenu item.
  await expect(archive).not.toBeFocused();
  await expect.poll(() => page.evaluate(() => window.events.lastBounds.length)).toBe(2);
  expect(await page.evaluate(() => window.events.lastBounds.map(rect => rect.cornerRadius))).toEqual([10, 10]);

  await page.keyboard.press("Escape");
  await expect(archive).toHaveCount(0);
  await expect(menu).toBeVisible();
  await eventLog(page, "menuCloses").toEqual([]);

  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(row).toBeFocused();
  await eventLog(page, "menuCloses").toEqual([true]);
  await eventLog(page, "lastBounds").toEqual([]);
  await eventLog(page, "selections").toEqual([]);
});

test("keyboard menu skips disabled items and navigates into and out of a submenu", async ({ page }) => {
  const row = rowButton(page);
  await row.press("Shift+F10");
  const menu = rootMenu(page);
  await expect(menu.getByRole("menuitem", { name: "Unavailable" })).toBeDisabled();
  await expect(menu.getByRole("separator")).toHaveCount(1);
  await expect(menu.getByRole("menuitem", { name: "Details" })).toBeFocused();
  const move = menu.getByRole("menuitem", { name: "Move to" });
  await page.keyboard.press("ArrowDown");
  await expect(move).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const archive = page.getByRole("menuitem", { name: "Archive" });
  await expect(archive).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(archive).toHaveCount(0);
  await expect(move).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(archive).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await eventLog(page, "selections").toEqual(["archive"]);
});

test("keyboard Tab and an outside click dismiss without selecting", async ({ page }) => {
  const row = rowButton(page);
  const menu = rootMenu(page);
  await row.press("Shift+F10");
  await expect(menu.getByRole("menuitem", { name: "Details" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(menu).toHaveCount(0);
  // Native Tab can leave the document; only Escape promises focus restoration here.
  await expect.poll(() => page.evaluate(() => window.events.menuCloses.length)).toBe(1);
  await row.click({ button: "right" });
  await expect(menu).toBeVisible();
  await page.getByRole("button", { name: "Outside control" }).click();
  await expect(menu).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.events.menuCloses.slice(1))).toEqual([false]);
  await eventLog(page, "selections").toEqual([]);
});

test("solid chrome makes the menu opaque and drops the backdrop filter", async ({ page }) => {
  const menu = rootMenu(page);
  const material = () => menu.evaluate(el => {
    const style = getComputedStyle(el);
    return {
      translucent: /\/\s*0?\.\d|rgba\(.*,\s*0?\.\d+\)/.test(style.backgroundColor),
      filter: style.backdropFilter || style.webkitBackdropFilter || "none",
    };
  });
  await rowButton(page).click({ button: "right" });
  expect(await material()).toMatchObject({ translucent: true, filter: expect.stringContaining("blur") });
  await page.evaluate(() => document.documentElement.dataset.chrome = "solid");
  expect(await material()).toEqual({ translucent: false, filter: "none" });
});

test("inline menu survives popover close, reopen and a handoff to another consumer", async ({ page }) => {
  await page.getByRole("button", { name: "Open settings" }).click();
  const trigger = page.getByRole("button", { name: "Choose template" });
  const templates = page.getByRole("menu", { name: "Templates" });
  const choice = templates.getByRole("menuitem", { name: "Blank template" });
  for (let opening = 0; opening < 3; opening++) {
    await trigger.click();
    await expect(choice).toBeFocused();
    if (opening === 0) {
      await page.keyboard.press("Enter");
      await eventLog(page, "selections").toEqual(["Blank template"]);
    }
    await trigger.click();
    await expect(templates).toHaveCount(0);
  }

  await trigger.click();
  await expect(choice).toBeFocused();
  await page.evaluate(() => {
    document.querySelector("#popover").hidePopover();
    document.querySelector("#settings-dialog").close();
    // Mount without waiting a frame for the previous consumer's cleanup.
    window.unmountInline = window.mountInline("inline", "Inline actions", "Pin session");
  });
  const inlineMenu = page.getByRole("menu", { name: "Inline actions" });
  const pin = inlineMenu.getByRole("menuitem", { name: "Pin session" });
  await expect(pin).toBeFocused();
  await expect(templates).toHaveCount(0);
  await page.keyboard.press("Enter");
  await eventLog(page, "selections").toEqual(["Blank template", "Pin session"]);
  await page.evaluate(() => window.unmountInline());
  await expect(inlineMenu).toHaveCount(0);
  await page.getByRole("button", { name: "Open settings" }).click();
  await trigger.click();
  await expect(choice).toBeFocused();
  await trigger.click();
  await expect(templates).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.events.mounts
    .filter(([, event]) => event === "ready").map(([label]) => label)))
    .toEqual(["Templates", "Templates", "Templates", "Templates", "Inline actions", "Templates"]);
});

function confirmation(page) {
  const panel = page.getByRole("dialog", { name: "Delete session?" });
  return {
    panel,
    cancel: panel.getByRole("button", { name: "Cancel", exact: true }),
    accept: panel.getByRole("button", { name: "Delete session", exact: true }),
    backdrop: page.locator(".pilot-confirm-backdrop"),
    trigger: page.getByRole("button", { name: "Delete session", exact: true }).first(),
    settings: page.getByRole("dialog", { name: "Settings", exact: true }),
    nestedTrigger: page.getByRole("button", { name: "Delete from settings" }),
  };
}

async function expectClosed(page, ui, trigger) {
  await expect(ui.panel).toHaveCount(0);
  await expect(ui.backdrop).toHaveCount(0);
  await expect(page.locator("style[data-pilot-confirm-style]")).toHaveCount(0);
  if (trigger) await expect(trigger).toBeFocused();
}

test("a dark phone confirmation draws its buttons from the sheet, not light system button colours", async ({ page }) => {
  const ui = confirmation(page);
  await page.emulateMedia({ colorScheme: "dark" });
  // As apps do (README): the tokens' light-dark() follow the page's colour scheme.
  await page.addStyleTag({ content: ":root { color-scheme: light dark; }" });
  await page.evaluate(() => {
    window.beginConfirmation({
      presentation: "mobile",
      review: change => change({ items: [], status: "No changed files or unpushed commits found.", disabled: false }),
    });
  });
  await expect(ui.cancel).toBeFocused();
  // Relative luminance from a computed colour, in 0-1.
  const luminance = async (locator, property) => locator.evaluate((el, p) => {
    const [r, g, b] = getComputedStyle(el)[p].match(/[\d.]+/g).map(Number);
    const scale = getComputedStyle(el)[p].startsWith("color(") ? 1 : 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / scale;
  }, property);
  // Cancel: light text on a dark, translucent fill.
  expect(await luminance(ui.cancel, "color")).toBeGreaterThan(0.7);
  expect(await luminance(ui.cancel, "backgroundColor")).toBeLessThan(0.6);
  // Delete: red text on the same fill, not on a black surface.
  const background = await ui.accept.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(background).toBe(await ui.cancel.evaluate(el => getComputedStyle(el).backgroundColor));
  const [r, g] = (await ui.accept.evaluate(el => getComputedStyle(el).color)).match(/[\d.]+/g).map(Number);
  expect(r).toBeGreaterThan(g);
  // A review with no items draws no empty list.
  await expect(ui.panel.locator(".pilot-confirm-items")).toHaveCount(0);
  await expect(ui.panel.getByText("No changed files or unpushed commits found.")).toBeVisible();
});

test("destructive confirmation starts on Cancel and wraps focus in both directions", async ({ page }) => {
  const ui = confirmation(page);
  await ui.trigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  await expect(ui.panel).toHaveAttribute("aria-modal", "true");
  await expect(ui.panel).toHaveAccessibleDescription("This permanently deletes the session.");
  await page.keyboard.press("Shift+Tab");
  await expect(ui.accept).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ui.cancel).toBeFocused();
  await page.keyboard.press("Enter");
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([false]);
});

test("explicit keyboard acceptance resolves once and returns focus", async ({ page }) => {
  const ui = confirmation(page);
  await ui.trigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(ui.accept).toBeFocused();
  await page.keyboard.press("Enter");
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([true]);
});

test("desktop backdrop cancels and releases the page for pointer input", async ({ page }) => {
  const ui = confirmation(page);
  await ui.trigger.press("Enter");
  await ui.backdrop.click({ position: { x: 12, y: 12 } });
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([false]);
  await page.getByRole("button", { name: "Outside control" }).click();
});

test("confirmation inside a native modal receives input and consumes Escape first", async ({ page }) => {
  const ui = confirmation(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await ui.nestedTrigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  await expect(ui.settings.getByRole("dialog", { name: "Delete session?" })).toHaveCount(1);
  await ui.cancel.click({ trial: true }); // Real hit-testing inside the native top layer.
  await page.keyboard.press("Escape");
  await expectClosed(page, ui, ui.nestedTrigger);
  await expect(ui.settings).toBeVisible();
  await eventLog(page, "confirmations").toEqual([false]);
  await eventLog(page, "hostEscapes").toBe(0);
  await eventLog(page, "parentCancels").toBe(0);

  await ui.nestedTrigger.press("Enter");
  await ui.accept.click();
  await expectClosed(page, ui, ui.nestedTrigger);
  await expect(ui.settings).toBeVisible();
  await eventLog(page, "confirmations").toEqual([false, true]);
});

test("confirmation cancels on native parent close or supplied abort signal", async ({ page }) => {
  const ui = confirmation(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await ui.nestedTrigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  await page.evaluate(() => document.querySelector("#settings-dialog").close());
  await expectClosed(page, ui);
  await eventLog(page, "confirmations").toEqual([false]);

  await ui.trigger.focus();
  await page.evaluate(() => {
    const controller = new AbortController();
    window.beginConfirmation({ signal: controller.signal });
    window.abortConfirmation = () => controller.abort();
  });
  await expect(ui.cancel).toBeFocused();
  await page.evaluate(() => window.abortConfirmation());
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([false, false]);
});

test("a parent dialog's late close event does not cancel a confirmation after it reopens", async ({ page }) => {
  const ui = confirmation(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  // `close` is dispatched in a later task, so it arrives after the dialog has opened again.
  await page.evaluate(() => {
    const settings = document.querySelector("#settings-dialog");
    window.lateClose = new Promise(resolve => settings.addEventListener("close", () => resolve(), { once: true }));
    settings.close();
    settings.showModal();
    window.beginConfirmation({ container: settings });
  });
  await expect(ui.cancel).toBeFocused();
  await page.evaluate(() => window.lateClose);
  await expect(ui.settings.getByRole("dialog", { name: "Delete session?" })).toHaveCount(1);
  await eventLog(page, "confirmations").toEqual([]);
  await ui.accept.click();
  await eventLog(page, "confirmations").toEqual([true]);
});

test("closing and reopening the parent dialog in one task cancels an open confirmation", async ({ page }) => {
  const ui = confirmation(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await ui.nestedTrigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  await page.evaluate(() => {
    const settings = document.querySelector("#settings-dialog");
    settings.close();
    settings.showModal();
  });
  await expect(ui.panel).toHaveCount(0);
  await expect(ui.settings).toBeVisible();
  await eventLog(page, "confirmations").toEqual([false]);
});

for (const [outcome, settle, result] of [["completes", "completePending", true], ["fails", "failPending", false]]) {
  test(`a pending action that ${outcome} after its parent dialog closes resolves ${result}`, async ({ page }) => {
    const ui = confirmation(page);
    await page.getByRole("button", { name: "Open settings" }).click();
    await page.evaluate(() => {
      const settings = document.querySelector("#settings-dialog");
      window.beginConfirmation({
        container: settings,
        onConfirm: () => new Promise((resolve, reject) => {
          window.completePending = () => resolve();
          window.failPending = () => reject(new Error("Could not delete session"));
        }),
      });
    });
    await ui.accept.click();
    await expect(ui.panel.getByRole("status")).toHaveText("Working…");
    await page.evaluate(() => document.querySelector("#settings-dialog").close());
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await eventLog(page, "confirmations").toEqual([]);
    await page.evaluate(name => window[name](), settle);
    await eventLog(page, "confirmations").toEqual([result]);
    await expect(ui.panel).toHaveCount(0);
  });
}

test("a concurrent confirmation resolves false without replacing the active one", async ({ page }) => {
  const ui = confirmation(page);
  await ui.trigger.press("Enter");
  await expect(ui.cancel).toBeFocused();
  expect(await page.evaluate(() => window.beginConfirmation())).toBe(false);
  await expect(ui.cancel).toBeFocused();
  await ui.accept.click();
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([false, true]);
});

test("pending acceptance blocks activation and dismissal until completion", async ({ page }) => {
  const ui = confirmation(page);
  await page.evaluate(() => { window.beginPendingConfirmation(); });
  await ui.accept.dblclick();
  await expect(ui.panel.getByRole("status")).toHaveText("Working…");
  await expect(ui.cancel).toBeDisabled();
  await expect(ui.accept).toBeDisabled();
  await expect(ui.panel).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  // Actionability checking would reject a deliberately blocked input.
  await ui.backdrop.click({ position: { x: 12, y: 12 }, force: true });
  await expect(ui.panel).toBeVisible();
  await eventLog(page, "confirmCalls").toBe(1);
  await eventLog(page, "confirmations").toEqual([]);
  await eventLog(page, "hostEscapes").toBe(0);
  await page.evaluate(() => window.completePending());
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([true]);
});

test("a rejected pending action reports failure and returns focus to Cancel", async ({ page }) => {
  const ui = confirmation(page);
  await page.evaluate(() => { window.beginPendingConfirmation(); });
  await ui.accept.click();
  await expect(ui.panel.getByRole("status")).toHaveText("Working…");
  await page.evaluate(() => window.failPending());
  await expect(ui.panel.getByRole("alert")).toHaveText("Could not delete session");
  await expect(ui.accept).toBeDisabled();
  await expect(ui.cancel).toBeFocused();
  await page.keyboard.press("Enter");
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmCalls").toBe(1);
  await eventLog(page, "confirmations").toEqual([false]);
});

test("content: the caller's element sits in the sheet, joins the focus loop and keeps its value after acceptance", async ({ page }) => {
  await page.evaluate(() => {
    const label = document.createElement("label");
    label.textContent = "Merge method ";
    const select = document.createElement("select");
    select.innerHTML = "<option>Squash</option><option>Rebase</option>";
    label.append(select);
    window.mergeMethod = select;
    window.beginConfirmation({ trigger: document.getElementById("delete"), content: label });
  });
  const ui = confirmation(page);
  const select = ui.panel.getByRole("combobox", { name: "Merge method" });
  await expect(select).toBeVisible();
  await expect(ui.cancel).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(select).toBeFocused();
  await select.selectOption("Rebase");
  await ui.accept.click();
  await expectClosed(page, ui, ui.trigger);
  await eventLog(page, "confirmations").toEqual([true]);
  expect(await page.evaluate(() => window.mergeMethod.value)).toBe("Rebase");
});

function alert(page, title = "Sync failed") {
  const panel = page.getByRole("alertdialog", { name: title });
  return { panel, ok: panel.getByRole("button", { name: "OK", exact: true }), backdrop: page.locator(".pilot-confirm-backdrop") };
}

test("an alert has one focused OK button and closes on Enter or Escape, returning focus", async ({ page }) => {
  const ui = alert(page);
  const trigger = page.getByRole("button", { name: "Outside control" });
  await trigger.focus();
  await page.evaluate(() => { window.beginAlert(); });
  await expect(ui.panel).toHaveAccessibleDescription("The network is unreachable.");
  await expect(ui.panel.getByRole("button")).toHaveCount(1);
  await expect(ui.ok).toBeFocused();
  await page.keyboard.press("Enter");
  await expectClosed(page, ui, trigger);
  await page.evaluate(() => { window.beginAlert(); });
  await expect(ui.ok).toBeFocused();
  await page.keyboard.press("Escape");
  await expectClosed(page, ui, trigger);
  await eventLog(page, "alerts").toEqual(["closed", "closed"]);
  await eventLog(page, "hostEscapes").toBe(0);
});

test("a second alert replaces the open one, and both resolve when it closes", async ({ page }) => {
  await page.evaluate(() => { window.beginAlert(); });
  await expect(alert(page).ok).toBeFocused();
  await page.evaluate(() => { window.beginAlert({ title: "Push failed", message: "Rejected by the remote." }); });
  const ui = alert(page, "Push failed");
  await expect(ui.panel).toHaveAccessibleDescription("Rejected by the remote.");
  await expect(page.getByRole("alertdialog")).toHaveCount(1);
  await expect(ui.ok).toBeFocused();
  await eventLog(page, "alerts").toEqual([]);
  await ui.ok.click();
  await expectClosed(page, ui);
  await eventLog(page, "alerts").toEqual(["closed", "closed"]);
});

test("an alert asked for during a confirmation opens after the confirmation closes", async ({ page }) => {
  const confirm = confirmation(page);
  await confirm.trigger.press("Enter");
  await expect(confirm.cancel).toBeFocused();
  await page.evaluate(() => { window.beginAlert(); });
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await confirm.cancel.click();
  await expect(alert(page).ok).toBeFocused();
  await eventLog(page, "confirmations").toEqual([false]);
  await alert(page).ok.click();
  await eventLog(page, "alerts").toEqual(["closed"]);
});

test("with focus outside it, an alert opens inside the open modal and takes input", async ({ page }) => {
  const ui = alert(page);
  await page.getByRole("button", { name: "Open settings" }).click();
  await page.evaluate(() => {
    document.activeElement.blur();
    window.beginAlert();
  });
  await expect(ui.ok).toBeFocused();
  expect(await ui.panel.evaluate(node => !!node.closest("#settings-dialog"))).toBe(true);
  await ui.ok.click();
  await expect(ui.panel).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toBeVisible();
  await eventLog(page, "alerts").toEqual(["closed"]);
});

test.describe("coarse pointer", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("nested confirmation auto-selects the bottom sheet and honors its touch dismissal policy", async ({ page }) => {
    const ui = confirmation(page);
    await page.addStyleTag({ content: ":root { font-size: 24px; }" });
    await page.getByRole("button", { name: "Open settings" }).tap();
    await ui.nestedTrigger.tap();
    await expect(ui.cancel).toBeFocused();
    // The sheet slides in; measure its resting position.
    await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished)));
    const presentation = await ui.panel.evaluate(node => {
      const box = node.getBoundingClientRect();
      return {
        anchored: Math.abs(box.bottom - innerHeight) < 2,
        inViewport: box.left >= 0 && box.right <= innerWidth,
        wraps: node.scrollWidth <= node.clientWidth,
        font: getComputedStyle(node).fontSize,
      };
    });
    expect(presentation).toEqual({ anchored: true, inViewport: true, wraps: true, font: "24px" });
    expect((await ui.cancel.boundingBox()).height).toBeGreaterThanOrEqual(48);
    expect((await ui.accept.boundingBox()).height).toBeGreaterThanOrEqual(48);
    await ui.backdrop.tap({ position: { x: 12, y: 12 } });
    await expect(ui.panel).toBeVisible();
    await ui.cancel.tap();
    await expectClosed(page, ui, ui.nestedTrigger);

    await page.evaluate(() => {
      window.beginConfirmation({
        trigger: document.querySelector("#nested-delete"),
        dismissOnOutside: true,
      });
    });
    await expect(ui.cancel).toBeFocused();
    await ui.backdrop.tap({ position: { x: 12, y: 12 } });
    await expectClosed(page, ui, ui.nestedTrigger);
    await expect(ui.settings).toBeVisible();
    await eventLog(page, "confirmations").toEqual([false, false]);
  });
});

test("Refresh transfers slot focus and activates via keyboard and pointer when enabled", async ({ page }) => {
  expect(await page.evaluate(() => window.mountRefresh())).toBe("refresh");
  const refresh = page.getByRole("button", { name: "Refresh", exact: true });
  await expect(refresh).toBeFocused();
  await expect(refresh).toHaveAttribute("data-action", "refresh");
  await expect(refresh.locator("svg")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await eventLog(page, "refreshes").toEqual(["refresh"]);
  await refresh.evaluate(button => { button.disabled = true; });
  await expect(refresh).toBeDisabled();
  await refresh.click({ force: true });
  await eventLog(page, "refreshes").toEqual(["refresh"]);
  await refresh.evaluate(button => { button.disabled = false; });
  await refresh.click();
  await eventLog(page, "refreshes").toEqual(["refresh", "refresh"]);
});

// Motion: reduced motion must not delay state changes or move focus.
const motionModes = {
  "prefers-reduced-motion": page => page.emulateMedia({ reducedMotion: "reduce" }),
  "data-motion=reduce": page => page.evaluate(() => { document.documentElement.dataset.motion = "reduce"; }),
};
const durations = (page, selector) => page.locator(selector).first().evaluate(el => {
  const style = getComputedStyle(el);
  return [style.animationDuration, style.transitionDuration];
});

test("by default the menu and the confirmation animate", async ({ page }) => {
  await rowButton(page).click({ button: "right" });
  await expect(rootMenu(page)).toBeVisible();
  expect((await durations(page, ".pilot-row-menu"))[0]).toBe("0.12s");
  await page.keyboard.press("Escape");
  await expect(rootMenu(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Delete session", exact: true }).first().press("Enter");
  expect((await durations(page, ".pilot-confirm"))[0]).toBe("0.18s");
  await page.keyboard.press("Escape");
  await expect(page.locator(".pilot-confirm")).toHaveCount(0);
});

for (const [mode, enable] of Object.entries(motionModes)) {
  test(`reduced motion (${mode}): menu opens and closes at once and keeps focus behaviour`, async ({ page }) => {
    await enable(page);
    const row = rowButton(page);
    await row.focus();
    await page.keyboard.press("Shift+F10");
    const menu = rootMenu(page);
    await expect(menu).toBeVisible();
    expect(await durations(page, ".pilot-row-menu")).toEqual(["0s", "0s"]);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".pilot-row-menu")).scale)).toBe("none");
    await expect(menu.getByRole("menuitem", { name: "Details" })).toBeFocused();
    await page.keyboard.press("Escape");
    // No pending animation: the menu is gone on the next frame, not after a transition.
    await expect(menu).toHaveCount(0, { timeout: 250 });
    await expect(row).toBeFocused();
  });

  test(`reduced motion (${mode}): confirmation opens and closes at once and keeps focus behaviour`, async ({ page }) => {
    await enable(page);
    const ui = confirmation(page);
    await ui.trigger.press("Enter");
    await expect(ui.panel).toBeVisible();
    for (const selector of [".pilot-confirm", ".pilot-confirm-backdrop"]) {
      expect(await durations(page, selector)).toEqual(["0s", "0s"]);
    }
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".pilot-confirm")).scale)).toBe("none");
    await expect(ui.cancel).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(ui.panel).toHaveCount(0, { timeout: 250 });
    await expect(ui.backdrop).toHaveCount(0, { timeout: 250 });
    await expect(ui.trigger).toBeFocused();
  });

  test(`reduced motion (${mode}): a busy Refresh button stops spinning`, async ({ page }) => {
    await enable(page);
    await page.evaluate(() => window.mountRefresh({ busy: true }));
    const refresh = page.getByRole("button", { name: "Refresh", exact: true });
    await expect(refresh).toHaveAttribute("aria-busy", "true");
    expect(await refresh.locator("svg").evaluate(svg => getComputedStyle(svg).animationName)).toBe("none");
    expect(await refresh.locator("svg").evaluate(svg => getComputedStyle(svg).opacity)).toBe("0.45");
  });
}

test("a busy Refresh button spins by default", async ({ page }) => {
  await page.evaluate(() => window.mountRefresh({ busy: true }));
  const svg = page.getByRole("button", { name: "Refresh", exact: true }).locator("svg");
  expect(await svg.evaluate(el => getComputedStyle(el).animationName)).toBe("pilot-refresh-spin");
});

const chrome = page => page.evaluate(() => document.documentElement.dataset.chrome ?? null);

test("the Reduce transparency setting persists across reload", async ({ page }) => {
  expect(await chrome(page)).toBeNull();
  await page.evaluate(() => window.chromePref.set(true));
  expect(await chrome(page)).toBe("solid");
  await page.reload();
  // chrome-boot.js applies it again before the module bundle loads.
  expect(await chrome(page)).toBe("solid");
  await page.waitForFunction(() => window.chromePref);
  expect(await page.evaluate(() => window.chromePref.get())).toBe(true);
  await page.evaluate(() => window.chromePref.set(false));
  await page.reload();
  expect(await chrome(page)).toBeNull();
});

test("a change in another window applies through the storage event", async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto(origin);
  await other.waitForFunction(() => window.chromePref);
  await other.evaluate(() => window.chromePref.set(true));
  await expect.poll(() => chrome(page)).toBe("solid");
  await other.evaluate(() => window.chromePref.set(false));
  await expect.poll(() => chrome(page)).toBeNull();
  await other.close();
});

test("storage failure does not throw and still applies to this window", async ({ page }) => {
  await page.evaluate(() => {
    const fail = () => { throw new DOMException("blocked", "SecurityError"); };
    Storage.prototype.getItem = fail;
    Storage.prototype.setItem = fail;
    Storage.prototype.removeItem = fail;
  });
  expect(await page.evaluate(() => {
    window.chromePref.set(true);
    const on = window.chromePref.get();
    window.chromePref.apply();
    return on;
  })).toBe(true);
  expect(await chrome(page)).toBe("solid");
  await page.evaluate(() => window.chromePref.set(false));
  expect(await chrome(page)).toBeNull();
});

test("chrome-boot.js survives unavailable storage on first paint", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  await page.reload(); // the fixture's pageerror collector fails the test on any throw
  expect(await chrome(page)).toBeNull();
});

test("a select picked with the pointer is marked until the next key press", async ({ page }) => {
  await page.evaluate(async () => {
    const { markPointerSelects } = await import("/menu.js");
    window.stopMarking = markPointerSelects();
    document.body.insertAdjacentHTML("beforeend",
      '<label>Sort <select id="sort"><option>Name</option><option>Date</option></select></label>');
  });
  const select = page.locator("#sort");
  await select.dispatchEvent("pointerdown");
  await expect(select).toHaveAttribute("data-pointer", "");
  await select.press("ArrowDown");
  await expect(select).not.toHaveAttribute("data-pointer");
  await page.evaluate(() => window.stopMarking());
  await select.dispatchEvent("pointerdown");
  await expect(select).not.toHaveAttribute("data-pointer");
});
