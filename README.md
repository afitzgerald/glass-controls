# glass-controls

Row menus, confirmations, a toolbar Refresh button and shared sheet, pane and phone behaviours for Tauri apps, plus shared Liquid Glass–style chrome tokens. The controls are Vue 3 components built on [Reka UI](https://reka-ui.com). A small mount API also lets non-Vue code open them. `tokens.css` defines the shared chrome material and a solid high-contrast fallback.

The package ships source. Your app compiles it with Vite and `@vitejs/plugin-vue`, so the app keeps a single Vue runtime.

## Install

```sh
npm install vue reka-ui github:afitzgerald/glass-controls#v0.5.2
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

Control radii, selected-row tint, accent colours and a focus colour that follows the system accent stay with each app.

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

The solid fallback makes fills opaque, strengthens borders and scrims, thickens the focus ring and removes the backdrop filter. It applies under `prefers-reduced-transparency: reduce`, `prefers-contrast: more` or `forced-colors: active`, and when the page sets `<html data-chrome="solid">`. Forced colors also maps every token to a system colour. Set the attribute yourself in WebViews that don't expose the media features.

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

## Reduce transparency preference

```js
import { chromePreference } from "glass-controls";
const pref = chromePreference("myapp.solidChrome"); // localStorage key
pref.get();      // boolean; false when storage is unavailable
pref.set(true);  // saves, then applies; storage errors are swallowed
pref.apply();    // sets or clears <html data-chrome="solid"> from the saved value
```

It also applies when another window changes the key (`storage` event). To avoid a flash of translucent chrome, load the boot script in `<head>`, before the CSS, with the same key:

```html
<script src="chrome-boot.js" data-key="myapp.solidChrome"></script>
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

## Behaviours

Plain-JS gestures and platform glue with no markup of their own. Your app keeps its classes and look. Each `bind*` function takes an optional `signal` (an `AbortSignal`) that removes its listeners.

```js
import {
  bindSeparator, bindSheetHandle, bindDrawer, dismissDialog, vModalDialog,
  bindPullRefresh, installAndroidBack, interceptSelects, selectChoices, installStatusBarTap,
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
```

## Contracts

`npm test` runs the unit tests in `tests/`, then builds a self-contained bundle and runs the shared behaviour contracts in Chromium and WebKit (the touch gestures run in Chromium only, since desktop WebKit has no `Touch`):

```sh
npm ci
npx playwright install chromium webkit
npm test
```

`npm test` also renders `catalog.html` and writes a screenshot of every role, the menu, the confirmation and the alert, in light and dark and in default and solid, to `catalog/<browser>/*.png` (gitignored). It also writes `motion-default*.png` and `motion-reduced*.png` for the menu, the centered sheet, the phone sheet and a busy Refresh button.

The contracts also check that, with reduced motion emulated (media query and `data-motion`), a menu and a confirmation open and close at once with `0s` computed durations and unchanged focus.

Each scenario also fails on any `console.error` or uncaught page error. Apps test their own command wiring and native behaviour separately.

## Catalog

`npm run catalog` serves `catalog.html` with Vite. It shows each role over a busy background, the controls (menu, confirmation, alert, Refresh), a scroll-edge section (scroll edge, pressed fill, hairline, sizes and type), a Motion section and Reduce transparency and Reduce motion toggles. Follow the system light/dark setting.

## Changing the package

- **Keep the catalog current.** Every visible control or state you add or change gets a way to show it in `catalog.html` and a screenshot in `contracts/catalog.spec.js` (light and dark, default and solid). Wait for the surface's open animation to end before the screenshot. Check the screenshots before you release.
- **Add a contract.** New behaviour gets a scenario in `contracts/` (or a unit test in `tests/`) that fails without it.
- **Stay app-neutral.** Code, comments, tests and this README describe behaviour in generic terms. They don't name the apps that use the package or point into their repositories.
- **Version.** A change that keeps every existing export working as documented, including new exports and fixes, is a point release (`0.5.0` → `0.5.1`). A change that removes or renames an export, or changes documented behaviour an app relies on, bumps the minor version (`0.5.x` → `0.6.0`). Release with a commit on `main` whose subject ends in `(X.Y.Z)`, plus a `vX.Y.Z` tag, and update the install line above.

## License

MIT. See [LICENSE](LICENSE).
