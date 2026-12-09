import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

// chrome-boot.js before first paint: the saved level, or the fallback on the named platforms only.
const boot = await readFile(new URL("../chrome-boot.js", import.meta.url), "utf8");
const origin = "http://shared-boot.test";
const html = attrs => `<!doctype html><script ${attrs}>${boot}</script><p>Boot</p>`;
const agents = {
  linux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
};

async function levelOn(browser, agent, attrs, saved) {
  const context = await browser.newContext({ userAgent: agents[agent] });
  const page = await context.newPage();
  await page.route("**/*", route => route.fulfill({ contentType: "text/html", body: html(attrs) }));
  await page.goto(origin);
  if (saved !== undefined) {
    await page.evaluate(saved => localStorage.setItem("boot.level", saved), saved);
    await page.reload();
  }
  const level = await page.evaluate(() => document.documentElement.dataset.chrome ?? null);
  await context.close();
  return level;
}

const linuxSolid = 'data-key="boot.level" data-fallback="solid" data-fallback-platforms="Linux"';

test("the solid fallback applies on Linux but not on Android or a Mac", async ({ browser }) => {
  expect(await levelOn(browser, "linux", linuxSolid)).toBe("solid");
  expect(await levelOn(browser, "android", linuxSolid)).toBeNull();
  expect(await levelOn(browser, "mac", linuxSolid)).toBeNull();
});

test("a saved level wins over the fallback, including a saved default", async ({ browser }) => {
  expect(await levelOn(browser, "linux", linuxSolid, "0")).toBeNull();
  expect(await levelOn(browser, "linux", linuxSolid, "tinted")).toBe("tinted");
  expect(await levelOn(browser, "mac", linuxSolid, "1")).toBe("solid");
  expect(await levelOn(browser, "mac", 'data-key="boot.level"')).toBeNull();
});
