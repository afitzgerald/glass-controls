# glass-controls

Row menus, confirmations, a toolbar Refresh button, a compact sidebar and shared sheet, pane and phone behaviours for Tauri apps, plus shared Liquid Glass–style chrome tokens. The controls are Vue 3 components built on [Reka UI](https://reka-ui.com). A small mount API also lets non-Vue code open them. `tokens.css` defines the shared chrome material and a solid high-contrast fallback.

The package ships source. Your app compiles it with Vite and `@vitejs/plugin-vue`, so the app keeps a single Vue runtime.

## Install

```sh
npm install vue reka-ui github:afitzgerald/glass-controls#v0.5.8
```

## Tokens

Load `tokens.css` before your own stylesheet. Each role is a set of variables:

| Role | Use | Variables |
| --- | --- | --- |
| Control group | Persistent actions and destinations: toolbars, tab bars | `--control-group-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `selected` (and `solid`, the opaque base) |
| Popover | Transient choices: menus, popovers | `--popover-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `selected` |
| Sheet | Modal panels over a scrim: dialogs, settings and create sheets, confirmations, phone bottom sheets | `--sheet-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `scrim`, `radius-phone` (top corners of a bottom sheet), `scrim-phone` (and `solid`) |
| State | Every focusable or disableable control | `--chrome-focus` (colour), `--chrome-focus-width`, `--chrome-focus-offset`, `--chrome-hover`, `--chrome-disabled-opacity` |

### Pressed fill, hairline, size and type

Shared values for common chrome. Use them for chrome only. Body, diff and terminal text keep their own sizes and colours.

| Variable | Default | Solid fallback | Use |
| --- | --- | --- | --- |
| `--chrome-pressed` | 10% black / 12% white | 24% black / 28% white; `Highlight` in forced colours | Background of a pressed button or row (`:active`), over any surface |
| `--chrome-hairline` | `CanvasText` at 12% | `CanvasText` | Colour of a 1px separator between chrome areas |
| `--chrome-toolbar-height` | `36px` | same | Height of a toolbar control group |
| `--chrome-hit-target` | `44px` | same | Minimum touch target |
| `--chrome-font-caption` | `11px` | same | Status lines, counts, quota labels |
| `--chrome-font-label` | `13px` | same | Menu rows, group headings, sheet text |
| `--chrome-font-nav` | `17px` | same | Phone navigation title and bar buttons |

Control radii, selected-row tint and accent colours stay with each app. `--chrome-focus` follows the system accent where WebKit exposes it (`-apple-system-control-accent`, so a Mac set to purple draws purple rings) and is system blue elsewhere; forced colours use `Highlight`.

`--control-group-tint` and `--control-group-tint-fg` carry the focus colour through the control-group material for one primary action (`.chrome-glass-button[data-prominent]`). It is 85% opaque, 97% when tinted and opaque when solid.

### Dynamic Type

On iOS, opt in with `<html data-chrome-type="dynamic">`. The root takes the system body text style, so the chrome sizes follow the Text Size and Bold Text settings: `--chrome-font-nav` becomes `1rem` (17px at the default size), `-label` `.765rem`, `-caption` `.647rem`, and the hit target, search field, phone menu row and tab bar grow with the text but never shrink below their defaults. Body, diff and terminal text that use `rem` follow too. Leave it off on the Mac, where the body style is 13px. Engines without the system text styles keep the fixed sizes.

### Phone layout

Shared sizes for phone screens. They are opaque or tinted, never blurred, so solid mode leaves them unchanged; forced colors maps the fills to system colours.

| Variable | Default | Use |
| --- | --- | --- |
| `--grouped-background` | `#f2f2f7` / `#1c1c1e` | Behind an inset grouped list |
| `--grouped-cell` | `#fff` / `#2c2c2e` | A group's rows |
| `--grouped-radius` | `26px` | A group's corners |
| `--search-fill` | `#7676801f` / `#7676803d` (a tint) | Capsule search field, over any background |
| `--search-height` | `44px` | Search field height |
| `--tab-bar-height` | `62px` | Floating tab bar; draw it in the control-group material |
| `--tab-bar-inset` | `21px` | Gap between the tab bar and the screen edges |
| `--phone-menu-width`, `--phone-menu-radius`, `--phone-menu-row-height` | `250px`, `36px`, `42px` | The phone row menu panel |
| `--grabber-fill` | `#c7c7cc` / `#5a5a5e` | The bar of `.chrome-grabber` |
| `--tab-bar-height-minimized` | `44px` | `.chrome-tab-bar[data-minimized]` |
| `--tab-bar-bottom` | `max(14px, safe area − 12px)` | Tab bar distance from the bottom, above the home indicator |
| `--sheet-detent-medium` | `50dvh` | Height of a sheet at its medium detent |
| `--sheet-inset` | `8px` | Gap around a medium-detent sheet |

Two classes draw common phone chrome from the tokens:

```html
<!-- 44px circle (one icon) or capsule (wider content) in the control-group material.
     Hover and press tint the material; focus draws the chrome ring; disabled dims it. -->
<button class="chrome-glass-button" aria-label="Back">…</button>

<!-- A 20px strip with a 36×5 bar near its top. Put it on a decorative element, or on the
     button you pass to bindSheetHandle; the strip is the hit area. -->
<button class="chrome-grabber" aria-label="Resize sheet"></button>

<!-- Primary action in tinted glass. -->
<button class="chrome-glass-button" data-prominent>Merge</button>

<!-- Floating tab bar: fixed, inset, in the control-group material. bindTabBarMinimize sets data-minimized. -->
<nav class="chrome-tab-bar" aria-label="Tabs">…</nav>

<!-- Detent sheet: data-detent="medium" floats inset with every corner round; "large" fills the height
     with the top corners round. bindSheetDetents sets it. Give it your own sheet material. -->
<dialog class="chrome-detent-sheet" data-detent="medium">…</dialog>
```

### Scroll edge

Where content scrolls under a header, add `chrome-scroll-edge` to the header and set `--scroll-edge-base` to the header's fill. The header must be positioned (`position: sticky` or `absolute`) and sit inside the scroller, and be its only sticky header (the edge follows the scroller, so per-section sticky headings would all show it). A fade of that colour, blurred, shows below it:

```css
.my-header { position: sticky; top: 0; background: var(--panel); --scroll-edge-base: var(--panel); }
```

```html
<header class="my-header chrome-scroll-edge">…</header>
```

| Variable | Default | Solid fallback |
| --- | --- | --- |
| `--scroll-edge-height` | `20px` | `1px` |
| `--scroll-edge-blur` | `blur(4px)` | `none` |
| `--scroll-edge-mask` | `linear-gradient(#000, transparent)` | `none` |

The edge is invisible at the top of the scroller and fades in over the first `--scroll-edge-height` of scroll (a scroll-driven animation, so it is not time-based and reduced motion does not change it). Where scroll-driven animations are missing, the edge always shows. The solid fallback replaces the fade with a 1px `CanvasText` line.

Content that people read or edit, such as diffs, terminals and forms, keeps its own opaque background. Don't use these tokens for it.

The solid fallback makes fills opaque, strengthens borders and scrims, thickens the focus ring and removes the backdrop filter. It applies under `prefers-reduced-transparency: reduce`, `prefers-contrast: more` or `forced-colors: active`, and when the page sets `<html data-chrome="solid">` (the app's own preference) or `<html data-transparency="reduce">` (the system setting). Forced colors also maps every token to a system colour. In WebViews that don't expose `prefers-reduced-transparency`, such as WebKit's, set `data-transparency="reduce"` from the system's Reduce Transparency setting. It applies the solid fallback whatever preference level `data-chrome` holds, and the saved preference stays as it is.

Rules that keep their own colours can still follow the fallback. Use these hooks:

```css
background: color-mix(in srgb, var(--panel) var(--chrome-mix, 88%), transparent);
backdrop-filter: var(--chrome-nofilter, blur(20px));
border: 1px solid var(--chrome-edge, #8886);
```

Use `light-dark()`-compatible colour schemes: set `color-scheme: light dark`, or a single scheme, on the root.

## Motion

| Token | Default | Reduced | Use | Consumed by |
| --- | --- | --- | --- | --- |
| `--chrome-duration-fast` | `.12s` | `0s` | Popovers, menus, toggles, disclosure arrows | row menu open and close |
| `--chrome-duration` | `.18s` | `0s` | Sheets, scrims, sliding rows and drawers | confirmation scrim and sheet |
| `--chrome-spin-duration` | `1s` | `0s` | One turn of an indeterminate spinner | busy Refresh icon |
| `--chrome-ease` | `ease-out` | same | Exits and plain slides | menu and sheet exits, scrim |
| `--chrome-ease-spring` | `cubic-bezier(.32, .72, 0, 1)` | same | Entrances that settle from the origin of the action | menu and sheet entrances |
| `--chrome-scale-from` | `.96` | `1` | Start scale of a popover or centered sheet | row menu, centered confirmation |
| `--chrome-slide-from` | `100%` | `0%` | Start offset of a bottom sheet | phone confirmation |
| `--chrome-busy-opacity` | `1` | `.45` | Opacity of a busy control's icon | busy Refresh icon |

Small state changes use `.12s`, panels `.18s` and spinners `1s`. Each surface opens from its origin: a menu scales from the anchor (`--reka-dropdown-menu-content-transform-origin`), a centered sheet fades and scales, and a phone sheet slides up from the bottom edge. Exits use the same distance and `--chrome-ease`. The keyframes animate the `scale`, `translate` and `opacity` properties, so the centering `transform` stays untouched.

Reduced motion applies under `prefers-reduced-motion: reduce` and when the page sets `<html data-motion="reduce">`. Set the attribute yourself in WebViews that don't expose the media feature. The rules:

- Durations become `0s` and the start scale and offset become "no movement", so every state change still happens at once. Reka unmounts a closing surface when its animation ends, and a `0s` animation ends at once.
- Spinners keep `animation: spin var(--chrome-spin-duration) linear infinite`. An infinite animation with a `0s` duration does not move, so no separate `prefers-reduced-motion` block is needed.
- A busy control (`busy: true` on Refresh) still sets `aria-busy="true"`. Its icon dims to `--chrome-busy-opacity` and stays still. A text-only button shows an ellipsis.
- Focus, initial focus and focus restoration don't depend on motion.

Write your own transitions as `transition: transform var(--chrome-duration) var(--chrome-ease)`. Under reduced motion they run for `0s`.

## Select popover

`select.css` makes a `<select>` open the popover material instead of the engine's own popup. Load it after `tokens.css`, and opt in with the `glass-selects` class on an ancestor, usually the root:

```css
@import "glass-controls/tokens.css";
@import "glass-controls/select.css";
```

```html
<html class="glass-selects">
```

The list uses the popover tokens. A ✓ marks the current choice, and the hovered row (else the keyboard-focused one) takes the system highlight. The closed select draws its chevron as a background image, the same in every engine; a select that sets its own `background` replaces it.

It needs `appearance: base-select`: Chromium 135+ and WebKit 27. An engine without it keeps its native popup, and nothing changes. A rule of your own that sets `appearance: none` on a select with a more specific selector stops it; override that with `appearance: base-select`.

## Reduce transparency preference

Three levels: `default` (glass), `tinted` (fills 97% opaque, blur kept: the step Apple calls tinted glass) and `solid` (opaque, no blur, strong edges).

```js
import { chromePreference } from "glass-controls";
const pref = chromePreference("myapp.solidChrome", { // localStorage key
  fallback: "solid", fallbackPlatforms: ["Linux"],  // optional: the level when nothing is saved, and where
});
pref.level();          // "default" | "tinted" | "solid"
pref.setLevel("tinted"); // saves, then applies; storage errors are swallowed
pref.get();            // boolean: level() === "solid"
pref.set(true);        // setLevel("solid"), or "default" for false
pref.apply();          // sets or clears <html data-chrome> from the saved value
```

Saved values are `"1"` (solid), `"tinted"` and `"0"` (default). Turning solid off saves `"0"`, so a solid fallback can't bring it back. The fallback applies where `navigator.userAgent` contains one of the platform words; Android never counts as Linux. No words means everywhere. Use it to start Linux builds solid, where WebKitGTK's blur is slow.

It also applies when another window changes the key (`storage` event). To avoid a flash of translucent chrome, load the boot script in `<head>`, before the CSS, with the same key and fallback:

```html
<script src="chrome-boot.js" data-key="myapp.solidChrome" data-fallback="solid" data-fallback-platforms="Linux"></script>
```

With Vite, import it as `glass-controls/chrome-boot.js?url` or copy it into `public/`.

## Controls

```js
import { createRowMenu, mountPhoneRowMenu, confirmAction, alertAction, mountToolbarRefresh } from "glass-controls";

// Desktop context menu anchored to a point or element.
const menu = createRowMenu();
menu.open({
  label: "Session actions",
  anchor: () => new DOMRect(x, y, 0, 0),
  keyboard: false,                       // true focuses the first item
  items: [[{ label: "Details", onSelect: showDetails }],
          [{ label: "Move to", children: [{ label: "Archive", onSelect: archive }] }]],
  onClose: restoreFocus => {},
  onBounds: rects => {},                 // optional: visible panel bounds, e.g. for native hit-testing
});

// Inline menu inside an existing popover or sheet.
const unmount = mountPhoneRowMenu(host, { label, items, onReady, onClose });

// Confirmation: resolves true only on explicit acceptance; at most one open at a time.
const ok = await confirmAction({
  title: "Delete session?", confirmLabel: "Delete", destructive: true,
  trigger: button, signal,               // focus returns to trigger; abort cancels
  onConfirm: async () => deleteSession(), // optional pending action; a rejection keeps the dialog open
  content: methodLabel,                  // optional element shown under the message (e.g. a <select>);
                                         // keep a reference and read it after the promise resolves
});

// One-button alert in the same sheet (role="alertdialog"). OK, Escape and the scrim all close it;
// it resolves when it closes. A second alert replaces the open one's title and message (both
// promises resolve when it closes). An alert asked for while a confirmation is open waits for it.
await alertAction({
  title: "Sync failed", message: String(error),
  okLabel: "OK",                         // default
  trigger, container, signal,            // as confirmAction
});
// Both default to the open dialog that holds the focused element, then the last open modal
// <dialog>, then <body>, so an alert from background work is not left inert behind a modal.

// Mount a Refresh button into a slot element. Other attributes pass through to the <button>.
// Without an icon, `label` is the button text.
const button = mountToolbarRefresh(slot, { "aria-label": "Refresh", icon: svg, onClick: refresh });
// busy: true spins the icon and sets aria-busy; reduced motion shows a still, dimmed icon.

// Call once at startup. WebKit treats a <select> picked with the mouse as :focus-visible,
// so its ring stays after the pick. This marks such a select with data-pointer until the next
// key press. Draw select rings with :focus-visible:not([data-pointer]).
const stop = markPointerSelects();

// Call once on touch-first platforms (phones). Keeps <html class="touch-input"> while input is
// touch or pen: set at start and on a touch or pen press, cleared by a mouse press or Tab.
// Hide focus rings a tap caused with `.touch-input` selectors; the confirmation and alert do.
const stopTouch = markTouchInput();
```

Your app owns commands, permission checks, stale-target validation and native integration. The controls own rendering, keyboard navigation, focus restoration and dismissal.

## Compact sidebar

`sidebar.css` and `bindSidebarShelf` draw a sidebar that collapses to a strip of icons. While a mouse
rests on the strip, the full sidebar opens over the content beside it as a shelf, and the layout never
moves. Load the CSS after `tokens.css`:

```css
@import "glass-controls/tokens.css";
@import "glass-controls/sidebar.css";
```

```html
<aside class="chrome-sidebar" data-compact>
  <h2 class="chrome-sidebar-heading">Inbox</h2>
  <button class="chrome-sidebar-item" aria-current="page">
    <svg aria-hidden="true">…</svg><span class="chrome-sidebar-label">Review</span><span class="chrome-sidebar-count">3</span>
  </button>
  <div class="chrome-sidebar-full">Only in the full sidebar</div>
</aside>
```

| Part | Full | Compact | Shelf |
| --- | --- | --- | --- |
| `.chrome-sidebar` | The column | `data-compact`; your layout gives it `--chrome-sidebar-compact-width` (`52px`) | `data-shelf`; `--chrome-sidebar-shelf-width` (`240px`) over the content, on `--chrome-sidebar-fill` (`Canvas`) with a hairline and a shadow |
| `.chrome-sidebar-item` | Icon, label and count in a 32px row; hover, pressed, selected (`aria-current`, `aria-pressed`), focus and disabled from the state tokens | Icon centred | As full |
| `.chrome-sidebar-label`, `.chrome-sidebar-full` | Shown | Hidden | Shown |
| `.chrome-sidebar-heading` | Shown | Keeps its space, hidden | Shown |
| `.chrome-sidebar-count` | A pill after the label; hidden when empty | A badge on the icon's corner | As full |

A sidebar on the trailing edge takes `data-side="end"`, and its shelf opens towards the start. The
shelf fades in over `--chrome-duration-fast`, so reduced motion opens it at once.

```js
import { bindSidebarShelf } from "glass-controls";

// Opens the shelf (data-shelf) `delay` ms after a mouse enters a compact sidebar, and closes it
// `delay` ms after it leaves (a number, or a function read each time, for a setting). Touch and pen never open it. Escape closes it. enabled() is checked
// on each entry; onChange(open) reports each change. Returns close(), which closes it at once.
const closeShelf = bindSidebarShelf(aside, {
  delay: 150, enabled: () => aside.hasAttribute("data-compact"), onChange: open => {},
});
// Expanding the sidebar: remove data-compact, then closeShelf().
```

The shelf is visual only: the same elements show, so focus order and accessible names don't change.
Give the expand control an `aria-expanded` that follows `data-compact`, not the shelf.

For a strip only a few points wide, `bindSidebarShelf` (and `bindCompactSidebar`) take two more options:

```js
bindSidebarShelf(aside, {
  // While this returns true (a row's context menu is open, say) a pointer leaving the sidebar keeps the shelf
  // open. It closes at the first mouse move outside once hold() is false.
  hold: () => !!document.querySelector("[role=menu]"),
  // Opens the shelf at once, ignoring `delay`, when a mouse leaves the window across the sidebar's edge or heads
  // towards the edge within `reach` px (default `--chrome-sidebar-shelf-width`). `side()` is "start" or "end"
  // (default `data-side`). A held button (a drag) never opens it. A shelf opened this way closes at the first
  // mouse move outside the sidebar.
  edge: { reach: 300, side: () => "start" },
});
```

`bindCompactSidebar(aside, { compact, enabled, delay, onChange, signal })` is `bindSidebarShelf` plus the
collapsed state, for an app that keeps it in a store. `compact()` says whether the sidebar is collapsed.
`sync()` sets `data-compact` from it and closes the shelf when the sidebar expands or `enabled()` turns
false, so call it from the `watch` (or store write) that follows either. It returns `{ sync, close }`
and runs `sync()` once. `enabled()` adds your own condition, such as a setting or focus mode, to being compact.

```js
const { sync } = bindCompactSidebar(aside, {
  compact: () => store.sidebarCollapsed, enabled: () => store.sidebarShelf && !store.focusMode, delay: () => store.shelfDelayMs,
});
watch(() => [store.sidebarCollapsed, store.sidebarShelf, store.focusMode], sync);
```

Apps usually offer three settings: the sidebar as icons or the full list (`data-compact`), whether
hovering shows the full list (`enabled`), and the hover delay (`delay`; 0, 150, 300 or 600 ms).

## Behaviours

Plain-JS gestures and platform glue with no markup of their own. Your app keeps its classes and look. Each `bind*` function takes an optional `signal` (an `AbortSignal`) that removes its listeners.

```js
import {
  bindSeparator, bindSheetHandle, bindDrawer, dismissDialog, vModalDialog,
  bindPullRefresh, installAndroidBack, interceptSelects, selectChoices, installStatusBarTap,
  bindSheetDetents, bindTabBarMinimize, bindSidebarShelf, bindCompactSidebar,
} from "glass-controls";

// A role="separator" that resizes a pane. Pointer drag (with capture; a press focuses it), arrows (Shift for a bigger
// step), Home/End to the bounds, Enter or double-click to reset. It keeps aria-valuemin/max/now
// (and aria-valuetext) up to date and adds `resizing` to the handle while dragging.
const sync = bindSeparator(handle, {
  get: () => pane.getBoundingClientRect().width,
  set: width => root.style.setProperty("--pane-width", `${width}px`), // already clamped
  min: 200, max: () => root.clientWidth - 400,   // numbers or functions
  axis: "x",                                     // "y" uses clientY and ArrowUp/ArrowDown
  direction: 1,                                  // -1 (or a function) for a pane on the right
  reset: () => root.style.removeProperty("--pane-width"),
  valueText: width => `${width} points`,
  onStart, onEnd: cancelled => {},               // cancelled after pointercancel
});
// Call sync() when the layout changes, so the ARIA bounds stay right.

// A bottom-sheet grab handle: a tap, a swipe up and a swipe down each get a callback, and onDrag
// reports the offset while dragging. Keyboard and assistive-technology clicks always count as a tap.
bindSheetHandle(button, { onTap, onSwipeUp, onSwipeDown, onDrag, onDragEnd, preserveFocus: false });

// An iOS-style drawer: a drag down from the top 72px, or a tap on the backdrop, dismisses the
// dialog. Dismissing sends a cancelable "cancel" first, so a sheet busy saving can refuse.
bindDrawer(dialog, { dragArea: 72, distance: 120 });
dismissDialog(dialog);                           // the same cancel-then-close, on demand

// Vue: keep a <dialog> open as a modal while the component draws it.
// <dialog v-modal-dialog v-if="open">…</dialog>

// Pull down on a list at its top to refresh. Draw your own hint from onHint.
bindPullRefresh(list, { refresh, isRefreshing: () => busy, onHint: ({ height, ready }) => {}, threshold: 70 });

// Android: MainActivity calls window.appBack() before Back reaches the WebView history. It closes
// an open menu or popover first, then dismisses the top modal dialog. Returns false when nothing
// is open or skip(dialog) is true. Returns a function that removes the bridge.
installAndroidBack("appBack", { skip: dialog => dialog.id === "diff-sheet" });

// Android: show your own sheet in place of the native <select> popup. selectChoices gives the
// select's accessible name and its options in groups; each choice's pick() sets the value and fires
// input and change, so the code that owns the select needs no changes.
interceptSelects(select => openSheet(selectChoices(select)));
// → { title, groups: [{ label, choices: [{ label, selected, disabled, pick() }] }] }

// iOS: the native shell dispatches a `statusbartap` window event; this scrolls the scrolled pane
// under the screen centre back to the top. Returns a function that removes the listener.
installStatusBarTap();

// Sheet detents on a grab handle: a swipe up goes one detent larger, a swipe down one smaller, and a swipe
// down from the smallest calls onDismiss. A tap or keyboard activation toggles smallest and largest.
const detents = bindSheetDetents(sheet, handle, { detents: ["medium", "large"], initial: "medium", onChange, onDismiss });
detents.set("large"); detents.get();

// Shrinks a .chrome-tab-bar while its content scrolls down; any scroll up, or the top, restores it.
bindTabBarMinimize(scroller, tabBar, { threshold: 8 });
```

## Design rules

The tokens can't enforce these; reviews should.

- **No glass on glass.** Glass floats over content, never over other glass. A menu opened from a toolbar is the one exception: it is transient. Inside a sheet, use opaque rows and plain buttons, not `.chrome-glass-button`.
- **Blur budget.** Keep two or three blurred surfaces on screen at once. Each backdrop filter is a compositing pass, and on iPhone a list scrolling under several of them drops frames. Never animate a blur radius; animate opacity, scale or translate.
- **Concentric corners.** A shape inside another keeps the same centre of curvature: inner radius = outer radius − padding. A row with 6px of padding inside a 26px group has a 20px radius: `calc(var(--grouped-radius) - 6px)`. A capsule inside a capsule stays a capsule.
- **Glass is for navigation and actions.** Content people read or edit stays opaque.
- **Status needs a shape as well as a colour.** Pair a status colour with an icon or glyph, so Differentiate Without Color and colour blindness lose nothing.
- **Use native controls first.** WebKit draws the iOS switch for `<input type="checkbox" switch>`; native `<select>`, date and colour inputs already match the platform.
- **Smart Invert.** Under `@media (inverted-colors: inverted)` the system inverts the page. Re-invert photos and video in your own content (`filter: invert(1) hue-rotate(180deg)`); leave the chrome alone.
- **Real material behind the window on a Mac.** CSS blur only blurs the page. For a sidebar that shows the desktop through it, give the window a native material (Tauri `windowEffects`, the `sidebar` effect) and draw that pane transparent. Keep the CSS glass for controls that float over content.

## Contracts

`npm test` runs the unit tests in `tests/`, then builds a self-contained bundle and runs the shared behaviour contracts in Chromium and WebKit (the touch gestures run in Chromium only, since desktop WebKit has no `Touch`):

```sh
npm ci
npx playwright install chromium webkit
npm test
```

`npm test` also renders `catalog.html` and writes a screenshot of every role, the phone layout, the menu, the confirmation (plain and with content) and the alert, in light and dark and in default, tinted and solid, to `catalog/<browser>/*.png` (gitignored). It also writes `motion-default*.png` and `motion-reduced*.png` for the menu, the centered sheet, the phone sheet and a busy Refresh button. Only a local run writes them: CI sets `CI`, so it runs the same open and close checks but takes no screenshots and produces no PNGs.

The contracts also check that, with reduced motion emulated (media query and `data-motion`), a menu and a confirmation open and close at once with `0s` computed durations and unchanged focus.

Each scenario also fails on any `console.error` or uncaught page error. Apps test their own command wiring and native behaviour separately.

## Catalog

`npm run catalog:ios` (macOS with Xcode) serves the catalog and screenshots each section in Safari on an iOS Simulator, light and dark, to `catalog/ios/`. It is an optional manual check, not part of `npm test` or CI: Playwright's WebKit is not the iPhone web view, so use it only when a change touches iPhone-specific visuals (backdrop blur, safe areas, system text styles).

`npm run catalog` serves `catalog.html` with Vite. It shows each role over a busy background, the controls (menu, confirmation, alert, Refresh), a scroll-edge section (scroll edge, pressed fill, hairline, sizes and type), a phone layout section (grouped list, search, glass buttons, grabber, tab bar, detents), a compact sidebar section (full, compact and shelf), a confirmation with content, a Motion section and Reduce transparency, More opaque glass and Reduce motion toggles. Follow the system light/dark setting.

## Changing the package

- **Keep the catalog current.** Every visible control or state you add or change gets a way to show it in `catalog.html` and a screenshot in `contracts/catalog.spec.js` (light and dark, default and solid). Wait for the surface's open animation to end before the screenshot.
- **Attach the screenshots to the PR.** CI doesn't produce them. For a visible change, run `npm test` locally, look at the affected `catalog/<browser>/*.png` files, and attach them to the PR in Chromium and WebKit, light and dark: `gh pr create` or `gh pr edit` with `--attach <path>`, and the same local path in the body (`![…](<path>)`).
- **Add a contract.** New behaviour gets a scenario in `contracts/` (or a unit test in `tests/`) that fails without it.
- **Stay app-neutral.** Code, comments, tests and this README describe behaviour in generic terms. They don't name the apps that use the package or point into their repositories.
- **Version.** A change that keeps every existing export working as documented, including new exports and fixes, is a point release (`0.5.0` → `0.5.1`). A change that removes or renames an export, or changes documented behaviour an app relies on, bumps the minor version (`0.5.x` → `0.6.0`). Release with a commit on `main` whose subject ends in `(X.Y.Z)`, plus a `vX.Y.Z` tag, and update the install line above.

## License

MIT. See [LICENSE](LICENSE).
