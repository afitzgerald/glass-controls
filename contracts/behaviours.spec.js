import { readFile } from "node:fs/promises";
import { expect, test as base } from "@playwright/test";

// The plain-JS behaviours: separator, drawer, Android Back, pull to refresh, select sheet, status-bar tap, touch input.
const origin = "http://shared-behaviours.test";
const bundle = await readFile(new URL("../.contract-build/menu.js", import.meta.url));
const html = `<!doctype html><meta charset="utf-8"><title>Behaviours</title>
<style>body { margin: 0; } dialog { margin: auto auto 0; width: 300px; height: 200px; padding: 0; border: 0; }</style>
<main></main>
<script type="module">window.controls = await import("/menu.js");</script>`;

const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.route("**/*", route => {
      const url = route.request().url();
      if (url === `${origin}/`) return route.fulfill({ contentType: "text/html", body: html });
      if (url === `${origin}/menu.js`) return route.fulfill({ contentType: "application/javascript", body: bundle });
      if (url === `${origin}/favicon.ico`) return route.fulfill({ status: 204 });
      errors.push(`Unexpected request: ${url}`);
      return route.abort();
    });
    await page.goto(origin);
    await page.waitForFunction(() => window.controls);
    await use(page);
    expect(errors, "browser console.error and uncaught page errors").toEqual([]);
  },
});

// WebKit's desktop build has no Touch constructor, so the touch gestures run in Chromium only.
async function touch(page, selector, type, points) {
  await page.evaluate(({ selector, type, points }) => {
    const target = document.querySelector(selector);
    const touches = points.map(([x, y], identifier) => new Touch({ identifier, target, clientX: x, clientY: y }));
    const ending = type === "touchend" || type === "touchcancel";
    target.dispatchEvent(new TouchEvent(type, {
      bubbles: true, cancelable: true,
      touches: ending ? [] : touches, targetTouches: ending ? [] : touches, changedTouches: touches,
    }));
  }, { selector, type, points });
}

test("a separator drags, steps, jumps, resets and reports its value", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML =
      '<div id="pane" style="width:200px;height:40px;background:#ccc"></div><div id="grip" role="separator" tabindex="0" style="width:8px;height:40px"></div>';
    const pane = document.getElementById("pane");
    window.log = [];
    window.syncGrip = window.controls.bindSeparator(document.getElementById("grip"), {
      get: () => pane.getBoundingClientRect().width,
      set: width => { pane.style.width = `${width}px`; },
      min: 100, max: () => 400,
      reset: () => { pane.style.width = "200px"; },
      valueText: width => `${width} points`,
      onStart: () => log.push("start"), onEnd: cancelled => log.push(cancelled ? "cancel" : "end"),
    });
  });
  const grip = page.locator("#grip");
  const width = () => page.evaluate(() => document.getElementById("pane").getBoundingClientRect().width);
  await expect(grip).toHaveAttribute("aria-valuenow", "200");
  await expect(grip).toHaveAttribute("aria-valuemin", "100");
  await expect(grip).toHaveAttribute("aria-valuemax", "400");
  await expect(grip).toHaveAttribute("aria-valuetext", "200 points");

  const box = await grip.boundingBox();
  await page.mouse.move(box.x + 4, box.y + 20);
  await page.mouse.down();
  await expect(grip).toHaveClass(/resizing/);
  await expect(grip).toBeFocused();
  await page.mouse.move(box.x + 54, box.y + 20);
  await page.mouse.move(box.x + 1000, box.y + 20);
  expect(await width()).toBe(400);
  await page.mouse.up();
  await expect(grip).not.toHaveClass(/resizing/);
  expect(await page.evaluate(() => log)).toEqual(["start", "end"]);

  await grip.focus();
  await page.keyboard.press("ArrowLeft");
  expect(await width()).toBe(390);
  await page.keyboard.press("Shift+ArrowLeft");
  expect(await width()).toBe(350);
  await page.keyboard.press("Home");
  expect(await width()).toBe(100);
  await expect(grip).toHaveAttribute("aria-valuenow", "100");
  await page.keyboard.press("End");
  expect(await width()).toBe(400);
  await page.keyboard.press("Enter");
  expect(await width()).toBe(200);
  await page.keyboard.press("End");
  await grip.dblclick();
  expect(await width()).toBe(200);
  await expect(grip).toHaveAttribute("aria-valuenow", "200");
});

test("a mirrored vertical separator follows its direction and leaves other keys alone", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML = '<div id="grip" role="separator" aria-orientation="horizontal" tabindex="0" style="height:8px"></div>';
    let size = 150;
    window.size = () => size;
    window.controls.bindSeparator(document.getElementById("grip"), {
      axis: "y", direction: -1, min: 90, max: 300, get: () => size, set: value => { size = value; },
    });
  });
  const grip = page.locator("#grip");
  await grip.focus();
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => size())).toBe(140);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => size())).toBe(140);
  const box = await grip.boundingBox();
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(box.x + 4, box.y - 36);
  await page.mouse.up();
  expect(await page.evaluate(() => size())).toBe(180);
});

test("a drawer closes on a backdrop tap unless its cancel event is refused", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML = '<dialog id="sheet"><button>Inside</button></dialog>';
    const sheet = document.getElementById("sheet");
    window.controls.bindDrawer(sheet);
    sheet.showModal();
  });
  const open = () => page.evaluate(() => document.getElementById("sheet").open);
  await page.getByRole("button", { name: "Inside" }).click();
  expect(await open()).toBe(true);
  await page.evaluate(() => { document.getElementById("sheet").oncancel = event => event.preventDefault(); });
  await page.mouse.click(20, 20);
  expect(await open()).toBe(true);
  await page.evaluate(() => { document.getElementById("sheet").oncancel = null; });
  await page.mouse.click(20, 20);
  expect(await open()).toBe(false);
});

test("a drawer dismisses on a long drag down from its top strip and springs back from a short one", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "touch events need Chromium");
  await page.evaluate(() => {
    document.querySelector("main").innerHTML = '<dialog id="sheet"><p>Body</p></dialog>';
    const sheet = document.getElementById("sheet");
    window.controls.bindDrawer(sheet);
    sheet.showModal();
  });
  const top = (await page.locator("#sheet").boundingBox()).y;
  await touch(page, "#sheet", "touchstart", [[150, top + 10]]);
  await touch(page, "#sheet", "touchmove", [[150, top + 60]]);
  expect(await page.evaluate(() => document.getElementById("sheet").style.translate)).toBe("0px 50px");
  await page.waitForTimeout(200);
  await touch(page, "#sheet", "touchend", [[150, top + 60]]);
  expect(await page.evaluate(() => [document.getElementById("sheet").open, document.getElementById("sheet").style.translate]))
    .toEqual([true, ""]);

  await touch(page, "#sheet", "touchstart", [[150, top + 150]]);
  await touch(page, "#sheet", "touchmove", [[150, top + 400]]);
  expect(await page.evaluate(() => document.getElementById("sheet").style.translate)).toBe("");
  await touch(page, "#sheet", "touchend", [[150, top + 400]]);
  expect(await page.evaluate(() => document.getElementById("sheet").open)).toBe(true);

  await touch(page, "#sheet", "touchstart", [[150, top + 10]]);
  await touch(page, "#sheet", "touchmove", [[150, top + 150]]);
  await touch(page, "#sheet", "touchend", [[150, top + 150]]);
  expect(await page.evaluate(() => document.getElementById("sheet").open)).toBe(false);
});

test("Android Back closes a popover first, then the top sheet, and honours skip and refusal", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML =
      '<dialog id="lower"></dialog><dialog id="upper"><div id="pop" popover="auto">Menu</div></dialog><dialog id="history"></dialog>';
    window.uninstallBack = window.controls.installAndroidBack("appBack", { skip: dialog => dialog.id === "history" });
  });
  const back = () => page.evaluate(() => window.appBack());
  const state = () => page.evaluate(() => ["lower", "upper", "history"].map(id => document.getElementById(id).open));
  expect(await back()).toBe(false);
  await page.evaluate(() => {
    document.getElementById("lower").showModal();
    document.getElementById("upper").showModal();
    document.getElementById("pop").showPopover();
  });
  expect(await back()).toBe(true);
  expect(await page.evaluate(() => document.getElementById("pop").matches(":popover-open"))).toBe(false);
  expect(await state()).toEqual([true, true, false]);
  await page.evaluate(() => { document.getElementById("upper").oncancel = event => event.preventDefault(); });
  expect(await back()).toBe(true);
  expect(await state()).toEqual([true, true, false]);
  await page.evaluate(() => { document.getElementById("upper").oncancel = null; });
  expect(await back()).toBe(true);
  expect(await state()).toEqual([true, false, false]);
  await page.evaluate(() => document.getElementById("history").showModal());
  expect(await back()).toBe(false);
  expect(await state()).toEqual([true, false, true]);
  await page.evaluate(() => window.uninstallBack());
  expect(await page.evaluate(() => "appBack" in window)).toBe(false);
});

test("pull to refresh hints while pulling and refreshes only past the threshold", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "touch events need Chromium");
  await page.evaluate(() => {
    document.querySelector("main").innerHTML = '<div id="list" style="height:200px;overflow:auto"><div style="height:600px"></div></div>';
    window.hints = [];
    window.refreshes = 0;
    window.controls.bindPullRefresh(document.getElementById("list"), {
      refresh: () => refreshes++, onHint: hint => hints.push(hint),
    });
  });
  await touch(page, "#list", "touchstart", [[100, 20]]);
  await touch(page, "#list", "touchmove", [[100, 60]]);
  await touch(page, "#list", "touchend", [[100, 60]]);
  expect(await page.evaluate(() => [refreshes, hints])).toEqual([0, [{ height: 40, ready: false }, { height: 0, ready: false }]]);

  await page.evaluate(() => { hints.length = 0; });
  await touch(page, "#list", "touchstart", [[100, 20]]);
  await touch(page, "#list", "touchmove", [[100, 150]]);
  await touch(page, "#list", "touchend", [[100, 150]]);
  expect(await page.evaluate(() => [refreshes, hints])).toEqual([1, [{ height: 70, ready: true }, { height: 0, ready: false }]]);

  // A sideways drag is a scroll or swipe, not a pull.
  await page.evaluate(() => { hints.length = 0; });
  await touch(page, "#list", "touchstart", [[100, 20]]);
  await touch(page, "#list", "touchmove", [[300, 120]]);
  await touch(page, "#list", "touchend", [[300, 120]]);
  expect(await page.evaluate(() => [refreshes, hints])).toEqual([1, []]);
});

test("a select opens the app's sheet instead of the native popup, and a pick fires input and change", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML = `
      <label>Theme <select id="theme" required><option value="">Choose…</option><option value="light">Light</option>
        <optgroup label="Dark"><option value="dim" selected>Dim</option><option value="night" disabled>Night</option><option hidden>Hidden</option></optgroup>
        <option value="auto">Automatic</option></select></label>
      <select id="off" disabled><option>Off</option></select>
      <select id="many" multiple><option>A</option></select>`;
    window.opened = [];
    window.events = [];
    const theme = document.getElementById("theme");
    for (const type of ["input", "change"]) theme.addEventListener(type, () => events.push(`${type}:${theme.value}`));
    window.controls.interceptSelects(select => opened.push(select.id));
  });
  await page.locator("#theme").click();
  await page.locator("#theme").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press(" ");
  await page.locator("#many").click({ position: { x: 5, y: 5 } });
  await page.locator("#off").click({ force: true });
  expect(await page.evaluate(() => opened)).toEqual(["theme", "theme", "theme"]);

  const described = await page.evaluate(() => {
    const { title, groups } = window.controls.selectChoices(document.getElementById("theme"));
    window.groups = groups;
    return { title, groups: groups.map(group => ({ label: group.label, choices: group.choices.map(({ label, selected, disabled }) => [label, selected, disabled]) })) };
  });
  expect(described).toEqual({ title: "Theme", groups: [
    { label: "", choices: [["Light", false, false]] },
    { label: "Dark", choices: [["Dim", true, false], ["Night", false, true]] },
    { label: "", choices: [["Automatic", false, false]] },
  ] });
  await page.evaluate(() => { groups[1].choices[0].pick(); groups[0].choices[0].pick(); });
  expect(await page.evaluate(() => events)).toEqual(["input:light", "change:light"]);
});

test("a status-bar tap scrolls the scrolled pane under the screen centre to the top", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML =
      '<div id="pane" style="height:100vh;overflow:auto"><div style="height:3000px"></div></div>';
    document.getElementById("pane").scrollTop = 800;
    window.stopTap = window.controls.installStatusBarTap();
  });
  await page.evaluate(() => dispatchEvent(new Event("statusbartap")));
  await expect.poll(() => page.evaluate(() => document.getElementById("pane").scrollTop)).toBe(0);
  await page.evaluate(() => { document.getElementById("pane").scrollTop = 800; window.stopTap(); dispatchEvent(new Event("statusbartap")); });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.getElementById("pane").scrollTop)).toBe(800);
});

test("touch input marks the page until a mouse press or Tab, and stops on request", async ({ page }) => {
  const marked = () => page.evaluate(() => document.documentElement.classList.contains("touch-input"));
  const press = pointerType => page.evaluate(pointerType =>
    document.querySelector("main").dispatchEvent(new PointerEvent("pointerdown", { pointerType, bubbles: true })), pointerType);
  await page.evaluate(() => { window.stopTouch = window.controls.markTouchInput(); });
  expect(await marked()).toBe(true);
  await press("mouse");
  expect(await marked()).toBe(false);
  await press("touch");
  expect(await marked()).toBe(true);
  await page.keyboard.press("a");
  expect(await marked()).toBe(true);
  await page.keyboard.press("Tab");
  expect(await marked()).toBe(false);
  await press("pen");
  expect(await marked()).toBe(true);
  await page.evaluate(() => window.stopTouch());
  expect(await marked()).toBe(false);
  await press("touch");
  expect(await marked()).toBe(false);
});

test("the tab bar minimizes while content scrolls down and returns on a scroll up or at the top", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML =
      '<div id="list" style="height:300px;overflow:auto"><div style="height:3000px"></div></div><nav id="tabs"></nav>';
    window.controls.bindTabBarMinimize(document.getElementById("list"), document.getElementById("tabs"));
  });
  const minimized = () => page.evaluate(() => "minimized" in document.getElementById("tabs").dataset);
  const scrollTo = top => page.evaluate(top => {
    const list = document.getElementById("list");
    list.scrollTop = top;
    list.dispatchEvent(new Event("scroll"));
  }, top);
  await scrollTo(4);
  expect(await minimized()).toBe(false); // under the threshold
  await scrollTo(60);
  expect(await minimized()).toBe(true);
  await scrollTo(400);
  await scrollTo(395);
  expect(await minimized()).toBe(true); // a small jitter up keeps it small
  await scrollTo(370);
  expect(await minimized()).toBe(false);
  await scrollTo(500);
  expect(await minimized()).toBe(true);
  await scrollTo(0);
  expect(await minimized()).toBe(false);
});

test("sheet detents move one step per swipe, toggle on tap and dismiss from the smallest", async ({ page }) => {
  await page.evaluate(() => {
    document.querySelector("main").innerHTML =
      '<div id="sheet"><button id="grab" style="display:block;width:200px;height:40px">Resize sheet</button></div>';
    window.log = [];
    window.detents = window.controls.bindSheetDetents(document.getElementById("sheet"), document.getElementById("grab"), {
      onChange: detent => log.push(detent), onDismiss: () => log.push("dismiss"),
    });
  });
  const detent = () => page.evaluate(() => document.getElementById("sheet").dataset.detent);
  const box = await page.locator("#grab").boundingBox();
  const swipe = async dy => {
    await page.mouse.move(box.x + 100, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 100, box.y + 20 + dy, { steps: 4 });
    await page.mouse.up();
  };
  expect(await detent()).toBe("medium");
  await swipe(-80);
  expect(await detent()).toBe("large");
  await swipe(-80);
  expect(await detent()).toBe("large"); // already the largest
  await swipe(80);
  expect(await detent()).toBe("medium");
  await swipe(80);
  expect(await detent()).toBe("medium");
  await page.locator("#grab").press("Enter");
  expect(await detent()).toBe("large");
  await page.locator("#grab").click();
  expect(await detent()).toBe("medium");
  await page.evaluate(() => window.detents.set("large"));
  expect(await page.evaluate(() => [window.detents.get(), log])).toEqual(["large", ["large", "medium", "dismiss", "large", "medium", "large"]]);
});

test("the transparency preference stores three levels and falls back only on the named platforms", async ({ page }) => {
  const chrome = () => page.evaluate(() => document.documentElement.dataset.chrome ?? null);
  await page.evaluate(() => {
    localStorage.clear();
    window.pref = window.controls.chromePreference("contract.levels");
  });
  expect(await page.evaluate(() => [pref.level(), pref.get()])).toEqual(["default", false]);
  await page.evaluate(() => pref.setLevel("tinted"));
  expect(await chrome()).toBe("tinted");
  expect(await page.evaluate(() => [pref.level(), pref.get(), localStorage.getItem("contract.levels")])).toEqual(["tinted", false, "tinted"]);
  await page.evaluate(() => pref.set(true));
  expect(await page.evaluate(() => [pref.level(), localStorage.getItem("contract.levels")])).toEqual(["solid", "1"]);
  // Turning it off is stored, so a solid fallback cannot bring it back.
  await page.evaluate(() => pref.set(false));
  expect(await chrome()).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("contract.levels"))).toBe("0");

  const fallback = await page.evaluate(() => {
    localStorage.clear();
    const here = window.controls.chromePreference("contract.fallback", { fallback: "solid" }).level();
    const elsewhere = window.controls.chromePreference("contract.fallback", { fallback: "solid", fallbackPlatforms: ["NoSuchPlatform"] }).level();
    const saved = window.controls.chromePreference("contract.fallback", { fallback: "solid" });
    saved.set(false);
    return [here, elsewhere, saved.level()];
  });
  expect(fallback).toEqual(["solid", "default", "default"]);
});
