import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const tokens = await readFile(new URL("../tokens.css", import.meta.url), "utf8");
const page_html = `<!doctype html><meta charset="utf-8"><style>${tokens}
  :root { color-scheme: light dark; } body { margin: 0; }
  #probe { background: var(--chrome-pressed); border: 1px solid var(--chrome-hairline); height: var(--chrome-toolbar-height); width: var(--chrome-hit-target); }
  #caption { font-size: var(--chrome-font-caption); } #label { font-size: var(--chrome-font-label); } #nav { font-size: var(--chrome-font-nav); }
  #scroller { height: 100px; overflow: auto; }
  #scroller header { position: sticky; top: 0; height: 36px; background: #fff; --scroll-edge-base: #fff; }
  #scroller div { height: 600px; }
</style>
<div id="probe"></div><i id="caption">a</i><i id="label">a</i><i id="nav">a</i>
<div id="scroller"><header class="chrome-scroll-edge">Title</header><div></div></div>`;

// Computed colours come back as rgb(), rgba() or color(srgb ...) depending on the engine. Normalise to [r, g, b, a] in 0-255.
const rgba = text => {
  const [a, b, c, d = 1] = text.match(/[\d.]+/g).map(Number);
  return text.startsWith("color(") ? [a * 255, b * 255, c * 255, d].map(n => Math.round(n * 100) / 100) : [a, b, c, d];
};
const read = (page, selector, property, pseudo) =>
  page.evaluate(([s, p, ps]) => getComputedStyle(document.querySelector(s), ps)[p], [selector, property, pseudo]);

const states = {
  light: { scheme: "light" },
  dark: { scheme: "dark" },
  "solid attribute": { scheme: "light", attr: true },
  "solid attribute, dark": { scheme: "dark", attr: true },
  "more contrast": { scheme: "light", contrast: "more" },
  "more contrast, dark": { scheme: "dark", contrast: "more" },
};
const solid = state => state.attr || state.contrast;

test.beforeEach(async ({ page }) => { await page.setContent(page_html); });

for (const [name, state] of Object.entries(states)) {
  test(`chrome tokens in ${name}`, async ({ page }) => {
    await page.emulateMedia({
      colorScheme: state.scheme, contrast: state.contrast,
    });
    if (state.attr) await page.evaluate(() => document.documentElement.dataset.chrome = "solid");
    const ink = state.scheme === "dark" ? 255 : 0;

    const pressed = rgba(await read(page, "#probe", "backgroundColor"));
    expect(pressed.slice(0, 3)).toEqual([ink, ink, ink]);
    expect(pressed[3]).toBeCloseTo(solid(state) ? (ink ? .28 : .24) : (ink ? .12 : .1), 1);

    const hairline = rgba(await read(page, "#probe", "borderTopColor"));
    expect(hairline.slice(0, 3)).toEqual([ink, ink, ink]);
    expect(hairline[3]).toBeCloseTo(solid(state) ? 1 : .12, 2);

    expect(await read(page, "#probe", "height")).toBe("36px");
    expect(await read(page, "#probe", "width")).toBe("44px");
    expect(await Promise.all(["#caption", "#label", "#nav"].map(id => read(page, id, "fontSize"))))
      .toEqual(["11px", "13px", "17px"]);

    // Scroll edge: a 20px blurred fade; solid mode swaps it for a 1px edge with no filter and no mask.
    const edge = property => read(page, "#scroller header", property, "::after");
    expect(await edge("content")).toBe('""');
    expect(await edge("height")).toBe(solid(state) ? "1px" : "20px");
    expect(await edge("pointerEvents")).toBe("none");
    expect(await edge("top")).toBe("36px");
    const filter = await edge("backdropFilter");
    solid(state) ? expect(filter).toBe("none") : expect(filter).toContain("blur(4px)");
    const mask = (await edge("maskImage")) || (await edge("webkitMaskImage"));
    solid(state) ? expect(mask).toBe("none") : expect(mask).toContain("linear-gradient");
    const fade = await edge("backgroundImage");
    expect(fade).toContain("linear-gradient");
    expect(fade).toContain(solid(state) ? (ink ? "255" : "0, 0, 0") : "255, 255, 255");
  });
}

test("scroll edge appears only after the content scrolls under the header", async ({ page }) => {
  const opacity = () => read(page, "#scroller header", "opacity", "::after");
  const scrolls = await page.evaluate(() => CSS.supports("animation-timeline: scroll()"));
  if (!scrolls) { expect(await opacity()).toBe("1"); return; } // no scroll-driven animations: always shown
  expect(await opacity()).toBe("0");
  await page.evaluate(() => { document.getElementById("scroller").scrollTop = 40; });
  await expect.poll(opacity).toBe("1");
  await page.evaluate(() => { document.getElementById("scroller").scrollTop = 10; });
  await expect.poll(async () => Number(await opacity())).toBeCloseTo(.5, 1);
});

test("reduced motion leaves the scroll edge, pressed fill and sizes unchanged", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  expect(rgba(await read(page, "#probe", "backgroundColor"))[3]).toBeCloseTo(.1, 1);
  expect(await read(page, "#probe", "height")).toBe("36px");
  expect(await read(page, "#scroller header", "height", "::after")).toBe("20px");
  await page.evaluate(() => { document.getElementById("scroller").scrollTop = 40; });
  await expect.poll(() => read(page, "#scroller header", "opacity", "::after")).toBe("1");
});
