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
  #grouped { background: var(--grouped-background); } #cell { background: var(--grouped-cell); border-radius: var(--grouped-radius); }
  #search { background: var(--search-fill); height: var(--search-height); }
  #tabs { height: var(--tab-bar-height); margin: 0 var(--tab-bar-inset); }
  #phone-menu { width: var(--phone-menu-width); border-radius: var(--phone-menu-radius); min-height: var(--phone-menu-row-height); }
</style>
<div id="probe"></div><i id="caption">a</i><i id="label">a</i><i id="nav">a</i>
<div id="grouped"><div id="cell">Row</div></div><div id="search"></div><nav id="tabs"></nav><div id="phone-menu"></div>
<button class="chrome-glass-button" data-prominent id="prominent">Merge</button><i id="focus-probe" style="color: var(--chrome-focus)">a</i>
<nav class="chrome-tab-bar" id="tabbar"></nav><div class="chrome-detent-sheet" id="detent" data-detent="medium"></div>
<button class="chrome-glass-button" id="glass">+</button><button class="chrome-grabber" id="grabber" aria-label="Resize sheet"></button>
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

for (const [name, state] of Object.entries(states)) {
  test(`phone layout tokens, glass button and grabber in ${name}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: state.scheme, contrast: state.contrast });
    if (state.attr) await page.evaluate(() => document.documentElement.dataset.chrome = "solid");
    const dark = state.scheme === "dark";

    // Grouped lists and the search tint are not glass: solid mode leaves them alone.
    expect(rgba(await read(page, "#grouped", "backgroundColor"))).toEqual(dark ? [28, 28, 30, 1] : [242, 242, 247, 1]);
    expect(rgba(await read(page, "#cell", "backgroundColor"))).toEqual(dark ? [44, 44, 46, 1] : [255, 255, 255, 1]);
    expect(await read(page, "#cell", "borderTopLeftRadius")).toBe("26px");
    const search = rgba(await read(page, "#search", "backgroundColor"));
    expect(search.slice(0, 3)).toEqual([118, 118, 128]);
    expect(search[3]).toBeCloseTo(dark ? .24 : .12, 2);
    expect(await read(page, "#search", "height")).toBe("44px");
    expect(await read(page, "#tabs", "height")).toBe("62px");
    expect(await read(page, "#tabs", "marginLeft")).toBe("21px");
    expect(await Promise.all(["width", "borderTopLeftRadius", "minHeight"].map(p => read(page, "#phone-menu", p))))
      .toEqual(["250px", "36px", "42px"]);

    // Glass button: a 44px circle in the control-group material, opaque and unfiltered in solid mode.
    expect(await read(page, "#glass", "minWidth")).toBe("44px");
    expect(await read(page, "#glass", "minHeight")).toBe("44px");
    expect(await read(page, "#glass", "borderTopLeftRadius")).toBe("999px");
    expect(await read(page, "#glass", "fontSize")).toBe("17px");
    const glassFill = rgba(await read(page, "#glass", "backgroundColor"));
    expect(glassFill[3]).toBeCloseTo(solid(state) ? 1 : .81, 2);
    const glassFilter = await read(page, "#glass", "backdropFilter");
    solid(state) ? expect(glassFilter).toBe("none") : expect(glassFilter).toContain("blur(18px)");

    // Grabber: a 20px strip whose bar is 36 by 5.
    expect(await read(page, "#grabber", "height")).toBe("20px");
    const bar = property => read(page, "#grabber", property, "::after");
    expect([await bar("width"), await bar("height"), await bar("top")]).toEqual(["36px", "5px", "7px"]);
    expect(rgba(await bar("backgroundColor"))).toEqual(dark ? [90, 90, 94, 1] : [199, 199, 204, 1]);
  });
}

test("glass button tints its material on hover instead of replacing it, and keyboard focus draws the chrome ring", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  expect(await read(page, "#glass", "backgroundImage")).toBe("none");
  await page.locator("#glass").hover();
  expect(await read(page, "#glass", "backgroundImage")).toContain("linear-gradient");
  expect(rgba(await read(page, "#glass", "backgroundColor"))[3]).toBeCloseTo(.81, 2);
  // Reach it by keyboard so :focus-visible applies: focus it, Tab to the grabber, Shift+Tab back.
  await page.locator("#glass").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#glass")).toBeFocused();
  expect(await read(page, "#glass", "outlineWidth")).toBe("2px");
});

test("focus follows the system accent where the engine exposes it, and system blue elsewhere", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const accent = await page.evaluate(() => CSS.supports("color", "-apple-system-control-accent"));
  const focus = await read(page, "#focus-probe", "color");
  if (accent) {
    const system = await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.color = "-apple-system-control-accent";
      document.body.append(probe);
      return getComputedStyle(probe).color;
    });
    expect(focus).toBe(system);
  } else {
    expect(rgba(focus)).toEqual([0, 122, 255, 1]);
  }
});

test("tinted glass sits between the default and solid: nearly opaque fills, blur kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const alpha = async () => rgba(await read(page, "#glass", "backgroundColor"))[3];
  expect(await alpha()).toBeCloseTo(.81, 2);
  await page.evaluate(() => document.documentElement.dataset.chrome = "tinted");
  expect(await alpha()).toBeCloseTo(.97, 2);
  expect(await read(page, "#glass", "backdropFilter")).toContain("blur(18px)");
  await page.evaluate(() => document.documentElement.dataset.chrome = "solid");
  expect(await alpha()).toBe(1);
});

test("the system setting attribute makes glass solid over a lighter saved preference", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const glass = async () => [rgba(await read(page, "#glass", "backgroundColor"))[3], await read(page, "#glass", "backdropFilter")];
  await page.evaluate(() => document.documentElement.dataset.chrome = "tinted");
  await page.evaluate(() => document.documentElement.dataset.transparency = "reduce");
  expect(await glass()).toEqual([1, "none"]);
  expect(rgba(await read(page, "#probe", "borderTopColor"))[3]).toBe(1);
  await page.evaluate(() => delete document.documentElement.dataset.transparency);
  const [alpha, filter] = await glass();
  expect(alpha).toBeCloseTo(.97, 2);
  expect(filter).toContain("blur(18px)");
});

test("a prominent glass button carries the accent through the material", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const fill = rgba(await read(page, "#prominent", "backgroundColor"));
  const focus = rgba(await read(page, "#focus-probe", "color"));
  expect(fill.slice(0, 3)).toEqual(focus.slice(0, 3));
  expect(fill[3]).toBeCloseTo(.85, 2);
  expect(rgba(await read(page, "#prominent", "color"))).toEqual([255, 255, 255, 1]);
  await page.evaluate(() => document.documentElement.dataset.chrome = "solid");
  expect(rgba(await read(page, "#prominent", "backgroundColor"))[3]).toBe(1);
});

test("the tab bar floats inset in the control-group material and shrinks when minimized", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  expect(await read(page, "#tabbar", "position")).toBe("fixed");
  expect(await read(page, "#tabbar", "left")).toBe("21px");
  expect(await read(page, "#tabbar", "height")).toBe("62px");
  expect(await read(page, "#tabbar", "borderTopLeftRadius")).toBe("999px");
  expect(await read(page, "#tabbar", "backdropFilter")).toContain("blur(18px)");
  await page.evaluate(() => document.getElementById("tabbar").dataset.minimized = "");
  await expect.poll(() => read(page, "#tabbar", "height")).toBe("44px");
});

test("a medium detent floats inset with every corner round; a large one rounds only the top", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  const corners = () => Promise.all(["borderTopLeftRadius", "borderBottomLeftRadius", "marginLeft", "marginBottom"].map(p => read(page, "#detent", p)));
  expect(await corners()).toEqual(["38px", "38px", "8px", "8px"]);
  expect(await read(page, "#detent", "height")).toBe(`${await page.evaluate(() => innerHeight / 2)}px`);
  await page.evaluate(() => document.getElementById("detent").dataset.detent = "large");
  await expect.poll(corners).toEqual(["38px", "0px", "0px", "0px"]);
});

test("Dynamic Type, opted in, scales chrome text and touch sizes from the body text style", async ({ page }) => {
  const supported = await page.evaluate(() => CSS.supports("font", "-apple-system-body"));
  await page.evaluate(() => document.documentElement.dataset.chromeType = "dynamic");
  if (!supported) {
    // Engines without the system text styles keep the fixed sizes.
    expect(await read(page, "#nav", "fontSize")).toBe("17px");
    return;
  }
  const root = parseFloat(await read(page, "html", "fontSize"));
  expect(parseFloat(await read(page, "#nav", "fontSize"))).toBeCloseTo(root, 1);
  expect(parseFloat(await read(page, "#label", "fontSize"))).toBeCloseTo(root * .765, 1);
  expect(parseFloat(await read(page, "#glass", "minHeight"))).toBeCloseTo(Math.max(44, root * 2.59), 1);
});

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
