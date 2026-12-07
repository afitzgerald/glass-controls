import { readFile, mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const origin = "http://shared-controls.test";
const read = path => readFile(new URL(path, import.meta.url));
const files = {
  "/": ["text/html", await read("../catalog.html")],
  "/menu.js": ["application/javascript", await read("../.contract-build/menu.js")],
  "/chrome-boot.js": ["application/javascript", await read("../chrome-boot.js")],
  "/tokens.css": ["text/css", await read("../tokens.css")],
};
const root = new URL("../catalog/", import.meta.url).pathname;

test.use({ viewport: { width: 900, height: 900 } });

// Reviewers open catalog/*.png to see each role in light and dark, default and solid.
test("catalog renders every role and control in each state", async ({ page }, info) => {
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
  await expect(page.locator("[data-pilot-toolbar-refresh]")).toBeVisible();

  for (const scheme of ["light", "dark"]) {
    for (const mode of ["default", "solid"]) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate(solid => {
        if (solid !== (document.documentElement.dataset.chrome === "solid")) document.getElementById("solid").click();
      }, mode === "solid");
      await expect(page.locator(mode === "solid" ? "html[data-chrome=solid]" : "html:not([data-chrome])")).toHaveCount(1);
      const name = `${out}${scheme}-${mode}`;
      await page.screenshot({ path: `${name}.png`, fullPage: true });

      await page.getByRole("button", { name: "Open row menu" }).click();
      await expect(page.getByRole("menu", { name: "Session actions" })).toBeVisible();
      await page.screenshot({ path: `${name}-menu.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);

      await page.getByRole("button", { name: "Open confirmation" }).click();
      await expect(page.getByRole("dialog", { name: "Delete session?" })).toBeVisible();
      await page.screenshot({ path: `${name}-confirm.png` });
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Delete session?" })).toHaveCount(0);
    }
  }
  expect(errors).toEqual([]);
});
