import { readFile } from "node:fs/promises";
import { expect, test as base } from "@playwright/test";

// The compact sidebar: sidebar.css hides labels while compact, and bindSidebarShelf opens the full
// sidebar over the content on a mouse hover, without moving the layout.
const origin = "http://shared-sidebar.test";
const read = path => readFile(new URL(path, import.meta.url));
const files = {
  "/menu.js": ["application/javascript", await read("../.contract-build/menu.js")],
  "/tokens.css": ["text/css", await read("../tokens.css")],
  "/sidebar.css": ["text/css", await read("../sidebar.css")],
};
const html = `<!doctype html><meta charset="utf-8"><title>Sidebar</title>
<link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/sidebar.css">
<style>body { margin: 0 } main { display: grid; grid-template-columns: 52px 1fr; height: 300px } #content { height: 300px }</style>
<main>
  <aside class="chrome-sidebar" data-compact aria-label="Sidebar">
    <h2 class="chrome-sidebar-heading">Inbox</h2>
    <button class="chrome-sidebar-item" aria-current="page"><svg viewBox="0 0 20 20" aria-hidden="true"></svg><span class="chrome-sidebar-label">Review</span><span class="chrome-sidebar-count">3</span></button>
    <p class="chrome-sidebar-full">Full only</p>
  </aside>
  <div id="content"><button id="under">Content</button></div>
</main>
<script type="module">window.controls = await import("/menu.js");</script>`;

const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.route("**/*", route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/") return route.fulfill({ contentType: "text/html", body: html });
      const file = files[path];
      if (file) return route.fulfill({ contentType: file[0], body: file[1] });
      return route.fulfill({ status: 204 });
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.controls);
    // Park the pointer outside the sidebar: Chromium can count the default (0, 0) as already inside it,
    // so the first move into it would fire no pointerenter.
    await page.mouse.move(600, 200);
    await use(page);
    expect(errors, "browser console.error and uncaught page errors").toEqual([]);
  },
});

const aside = page => page.locator("aside");

test("compact hides labels and full-only parts, and the shelf shows them over the content", async ({ page }) => {
  await expect(page.locator(".chrome-sidebar-label")).toBeHidden();
  await expect(page.locator(".chrome-sidebar-full")).toBeHidden();
  await expect(page.locator(".chrome-sidebar-heading")).toHaveCSS("visibility", "hidden");
  // The count becomes a badge on the icon's corner.
  await expect(page.locator(".chrome-sidebar-count")).toHaveCSS("position", "absolute");
  const column = await page.locator("#content").boundingBox();

  await page.evaluate(() => document.querySelector("aside").setAttribute("data-shelf", ""));
  await expect(page.locator(".chrome-sidebar-label")).toBeVisible();
  await expect(page.locator(".chrome-sidebar-full")).toBeVisible();
  expect((await aside(page).boundingBox()).width).toBe(240);
  // The layout never moves: the content column keeps its place under the shelf.
  expect(await page.locator("#content").boundingBox()).toEqual(column);
});

test("a mouse resting on a compact sidebar opens the shelf after the delay, and leaving closes it", async ({ page }) => {
  await page.evaluate(() => {
    window.changes = [];
    window.delay = 150;
    window.closeShelf = window.controls.bindSidebarShelf(document.querySelector("aside"), {
      delay: () => window.delay, onChange: open => window.changes.push(open),
    });
  });
  await page.mouse.move(26, 40);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");
  await page.mouse.move(600, 200);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  expect(await page.evaluate(() => window.changes)).toEqual([true, false]);

  // Escape closes it, and close() does too.
  await page.mouse.move(26, 40);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");
  await page.locator(".chrome-sidebar-item").focus();
  await page.keyboard.press("Escape");
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  await page.mouse.move(600, 200);
  await page.mouse.move(26, 40);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");
  await page.evaluate(() => window.closeShelf());
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
});

test("the delay is read on each hover, and it waits for it", async ({ page }) => {
  await page.evaluate(() => {
    window.delay = 600;
    window.controls.bindSidebarShelf(document.querySelector("aside"), { delay: () => window.delay });
  });
  await page.mouse.move(26, 40);
  await page.waitForTimeout(250);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");
  await page.mouse.move(600, 200);
  await page.evaluate(() => { window.delay = 0; });
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
});

test("touch, pen, a disabled shelf and a full sidebar never open it", async ({ page }) => {
  await page.evaluate(() => {
    window.enabled = true;
    window.controls.bindSidebarShelf(document.querySelector("aside"), { delay: 0, enabled: () => window.enabled });
    const sidebar = document.querySelector("aside");
    for (const pointerType of ["touch", "pen"]) sidebar.dispatchEvent(new PointerEvent("pointerenter", { pointerType }));
  });
  await page.waitForTimeout(100);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);

  await page.evaluate(() => { window.enabled = false; });
  await page.mouse.move(26, 40);
  await page.waitForTimeout(100);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  await page.mouse.move(600, 200);

  // Default enabled(): only while data-compact is set.
  await page.evaluate(() => {
    const sidebar = document.querySelector("aside");
    sidebar.replaceWith(sidebar.cloneNode(true));
    const fresh = document.querySelector("aside");
    fresh.removeAttribute("data-compact");
    window.controls.bindSidebarShelf(fresh, { delay: 0 });
  });
  await page.mouse.move(26, 40);
  await page.waitForTimeout(100);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
});

test("bindCompactSidebar sets data-compact from compact(), and sync closes the shelf", async ({ page }) => {
  await page.evaluate(() => {
    window.state = { compact: true, enabled: true };
    window.changes = [];
    window.bound = window.controls.bindCompactSidebar(document.querySelector("aside"), {
      compact: () => window.state.compact, enabled: () => window.state.enabled, delay: 0, onChange: open => window.changes.push(open),
    });
  });
  await expect(aside(page)).toHaveAttribute("data-compact", "");
  await page.mouse.move(26, 40);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");

  // Turning the hover setting off closes an open shelf.
  await page.evaluate(() => { window.state.enabled = false; window.bound.sync(); });
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  await page.mouse.move(600, 200);

  // Expanding clears data-compact and closes an open shelf; a full sidebar never opens one.
  await page.evaluate(() => { window.state.enabled = true; window.bound.sync(); });
  await page.mouse.move(26, 40);
  await expect(aside(page)).toHaveAttribute("data-shelf", "");
  await page.evaluate(() => { window.state.compact = false; window.bound.sync(); });
  await expect(aside(page)).not.toHaveAttribute("data-compact", /.*/);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
  await page.mouse.move(600, 200);
  await page.mouse.move(26, 40);
  await page.waitForTimeout(100);
  await expect(aside(page)).not.toHaveAttribute("data-shelf", /.*/);
});
