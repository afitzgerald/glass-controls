import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const css = (await readFile(new URL("../tokens.css", import.meta.url), "utf8"))
  + await readFile(new URL("../select.css", import.meta.url), "utf8");
const html = `<!doctype html><meta charset="utf-8"><style>${css} :root { color-scheme: light dark; }</style>
<div class="glass-selects"><select aria-label="Inside"><option>One</option><option selected>Two</option><option>Three</option></select></div>
<select aria-label="Outside"><option>One</option><option>Two</option></select>`;

test("a select inside .glass-selects opens the popover and picks a choice", async ({ page }) => {
  await page.setContent(html);
  test.skip(!await page.evaluate(() => CSS.supports("appearance", "base-select")), "no base-select in this engine");
  const inside = page.getByRole("combobox", { name: "Inside" });
  const outside = page.getByRole("combobox", { name: "Outside" });
  // Only opted-in selects change; others keep the platform popup.
  expect(await outside.evaluate(s => getComputedStyle(s).appearance)).not.toBe("base-select");
  expect(await inside.evaluate(s => getComputedStyle(s).appearance)).toBe("base-select");

  await inside.click();
  await expect.poll(() => inside.evaluate(s => s.matches(":open"))).toBe(true);
  const picker = await inside.evaluate(s => {
    const style = getComputedStyle(s, "::picker(select)");
    return { radius: style.borderTopLeftRadius, appearance: style.appearance };
  });
  expect(picker).toEqual({ radius: "10px", appearance: "base-select" });
  // The check marks only the current choice.
  expect(await inside.locator("option").evaluateAll(options =>
    options.map(o => getComputedStyle(o, "::checkmark").visibility))).toEqual(["hidden", "visible", "hidden"]);

  await inside.getByRole("option", { name: "Three" }).click();
  await expect(inside).toHaveValue("Three");
  await expect.poll(() => inside.evaluate(s => s.matches(":open"))).toBe(false);
});
