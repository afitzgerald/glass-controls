import { readFile, mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const origin = "http://shared-controls.test";
const read = path => readFile(new URL(path, import.meta.url));
const files = {
  "/": ["text/html", await read("../catalog.html")],
  "/menu.js": ["application/javascript", await read("../.contract-build/menu.js")],
  "/chrome-boot.js": ["application/javascript", await read("../chrome-boot.js")],
  "/tokens.css": ["text/css", await read("../tokens.css")],
  "/select.css": ["text/css", await read("../select.css")],
};
const root = new URL("../catalog/", import.meta.url).pathname;

test.use({ viewport: { width: 900, height: 900 } });

// Reviewers open catalog/*.png to see each role in light and dark, default and solid.
// The sheet and its scrim fade in; wait for them to rest before the screenshot.
const settled = page => page.evaluate(() => Promise.all(document.getAnimations()
  .filter(animation => animation.effect?.target?.matches?.(".pilot-confirm, .pilot-confirm-backdrop"))
  .map(animation => animation.finished)));

test("catalog renders every role and control in each state", async ({ page }, info) => {
  // Over forty screenshots in one test: WebKit on a CI runner needs more than the 30s default.
  test.setTimeout(180_000);
  const out = `${root}${info.project.name}/`;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => message.type() === "error" && errors.push(message.text()));
  await page.route("**/*", route => {
    const path = new URL(route.request().url()).pathname;
    const file = files[path];
    return file ? route.fulfill({ contentType: file[0], body: file[1] })
      : route.fulfill({ status: 204 });
  });
  await mkdir(out, { recursive: true });
  await page.goto(origin);
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeVisible();

  for (const scheme of ["light", "dark"]) {
    for (const mode of ["default", "tinted", "solid"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate(mode => window.catalogLevel(mode), mode);
      await expect(page.locator(mode === "default" ? "html:not([data-chrome])" : `html[data-chrome=${mode}]`)).toHaveCount(1);
      const name = `${out}${scheme}-${mode}`;
      await page.screenshot({ path: `${name}.png`, fullPage: true });

      await page.getByRole("button", { name: "Open row menu" }).click();
      await expect(page.getByRole("menu", { name: "Session actions" })).toBeVisible();
      await page.screenshot({ path: `${name}-menu.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);

      await page.getByRole("button", { name: "Open confirmation" }).click();
      await expect(page.getByRole("dialog", { name: "Delete session?" })).toBeVisible();
      await settled(page);
      await page.screenshot({ path: `${name}-confirm.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Delete session?" })).toHaveCount(0);

      await page.locator("#phone-layout").screenshot({ path: `${name}-phone.png` });

      const select = page.getByRole("combobox", { name: "Thinking" });
      await select.click();
      await expect.poll(() => select.evaluate(s => s.matches(":open"))).toBe(true);
      await select.getByRole("option", { name: "High" }).hover();
      await page.screenshot({ path: `${name}-select.png` });
      await page.keyboard.press("Escape");

      await page.getByRole("button", { name: "Open merge confirmation" }).click();
      await expect(page.getByRole("dialog", { name: "Merge pull request?" }).getByRole("combobox", { name: "Merge method" })).toBeVisible();
      await settled(page);
      await page.screenshot({ path: `${name}-confirm-content.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Merge pull request?" })).toHaveCount(0);

      await page.getByRole("button", { name: "Open alert" }).click();
      await expect(page.getByRole("alertdialog", { name: "Sync failed" })).toBeVisible();
      await settled(page);
      await page.screenshot({ path: `${name}-alert.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
    }
  }

  // Motion: default (the busy icon spins) against Reduce motion (it stays still and dims).
  await page.emulateMedia({ colorScheme: "light" });
  for (const mode of ["default", "reduced"]) {
    if ((mode === "reduced") !== (await page.locator("html[data-motion=reduce]").count() === 1)) {
      await page.getByRole("button", { name: "Reduce motion" }).click();
    }
    const name = `${out}motion-${mode}`;
    await page.locator("#motion-demo").scrollIntoViewIfNeeded();
    await page.locator("#motion-demo").screenshot({ path: `${name}.png` });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.getByRole("menu", { name: "Motion menu" })).toBeVisible();
    await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.timeline === document.timeline && a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
    await page.screenshot({ path: `${name}-menu.png`, fullPage: true });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    for (const [button, suffix] of [["Centered sheet", "sheet"], ["Phone sheet", "phone"]]) {
      await page.getByRole("button", { name: button }).click();
      await expect(page.getByRole("dialog", { name: "Motion sheet" })).toBeVisible();
      await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.timeline === document.timeline && a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
      await page.screenshot({ path: `${name}-${suffix}.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
  expect(errors).toEqual([]);
});
