# glass-controls

Row menus, confirmations and a toolbar Refresh button for Tauri apps whose UI is mostly plain JavaScript. The controls are Vue 3 components built on [Reka UI](https://reka-ui.com). A small mount API lets non-Vue code open them. `tokens.css` defines the shared chrome material and a solid high-contrast fallback.

The package ships source. Your app compiles it with Vite and `@vitejs/plugin-vue`, so the app keeps a single Vue runtime.

## Install

```sh
npm install vue reka-ui github:afitzgerald/glass-controls#v0.4.0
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

Variables that both apps repeated with different literals. Use them for chrome only. Body, diff and terminal text keep their own sizes and colours.

| Variable | Default | Solid fallback | Use |
| --- | --- | --- | --- |
| `--chrome-pressed` | 10% black / 12% white | 24% black / 28% white; `Highlight` in forced colours | Background of a pressed button or row (`:active`), over any surface |
| `--chrome-hairline` | `CanvasText` at 12% | `CanvasText` | Colour of a 1px separator between chrome areas |
| `--chrome-toolbar-height` | `36px` | same | Height of a toolbar control group |
| `--chrome-hit-target` | `44px` | same | Minimum touch target |
| `--chrome-font-caption` | `11px` | same | Status lines, counts, quota labels |
| `--chrome-font-label` | `13px` | same | Menu rows, group headings, sheet text |
| `--chrome-font-nav` | `17px` | same | Phone navigation title and bar buttons |

The apps keep their own control radii (5 to 16px, no common value), selected-row tint, accent colours and focus colour where they follow the system accent.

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

The apps repeat `.1` to `.15s` for small state changes, `.16` to `.22s` for panels and `.75` to `1s` for spinners, so the tokens use `.12s`, `.18s` and `1s`. Each surface opens from its origin: a menu scales from the anchor (`--reka-dropdown-menu-content-transform-origin`), a centered sheet fades and scales, and a phone sheet slides up from the bottom edge. Exits use the same distance and `--chrome-ease`. The keyframes animate the `scale`, `translate` and `opacity` properties, so the centering `transform` stays untouched.

Reduced motion applies under `prefers-reduced-motion: reduce` and when the page sets `<html data-motion="reduce">`. Set the attribute yourself in WebViews that don't expose the media feature. The rules:

- Durations become `0s` and the start scale and offset become "no movement", so every state change still happens at once. Reka unmounts a closing surface when its animation ends, and a `0s` animation ends at once.
- Spinners keep `animation: spin var(--chrome-spin-duration) linear infinite`. An infinite animation with a `0s` duration does not move, so no separate `prefers-reduced-motion` block is needed.
- A busy control (`busy: true` on Refresh) still sets `aria-busy="true"`. Its icon dims to `--chrome-busy-opacity` and stays still. A text-only button shows an ellipsis.
- Focus, initial focus and focus restoration don't depend on motion.

Write your own transitions as `transition: transform var(--chrome-duration) var(--chrome-ease)`. Under reduced motion they run for `0s`.

### Adopting the tokens

App A (the larger app) and App B (the smaller one), both under `ui/`. Switch each rule to the tokens, then delete the listed `prefers-reduced-motion` block.

| File:line | Now | Becomes |
| --- | --- | --- |
| App A `app.css:145` | `animation: spin 1s linear infinite` | `spin var(--chrome-spin-duration) linear infinite` |
| App A `app.css:212` | `animation: spin 1s linear infinite` | `spin var(--chrome-spin-duration) linear infinite` |
| App A `app.css:266` | `transition: width .16s ease-out` | `width var(--chrome-duration) var(--chrome-ease)` |
| App A `app.css:930` | `transition: transform .18s ease-out` | `transform var(--chrome-duration) var(--chrome-ease)` |
| App A `settings.css:183` | `transition: transform .15s ease` | `transform var(--chrome-duration-fast) var(--chrome-ease)` |
| App A `settings.css:537` | `transition: transform .16s ease-out` | `transform var(--chrome-duration) var(--chrome-ease)` |
| App A `review.css:243` | `animation: pr-label-spin .75s linear infinite` | `pr-label-spin var(--chrome-spin-duration) linear infinite` |
| App A `review.css:535` | `animation: check-clock-spin 1.5s linear infinite` | `check-clock-spin calc(var(--chrome-spin-duration) * 1.5) linear infinite` |
| App A `review.css:1732` | `transition: transform .15s` | `transform var(--chrome-duration-fast) var(--chrome-ease)` |
| App A `review.css:1838` | `transition: transform .1s` | `transform var(--chrome-duration-fast) var(--chrome-ease)` |
| App A `review.css:1917` | `transition: transform .12s` | `transform var(--chrome-duration-fast) var(--chrome-ease)` |
| App B `mac-toolbar.css:189` | `animation: mac-spin .8s linear infinite` | `mac-spin var(--chrome-spin-duration) linear infinite` |
| App B `style.css:40` | `animation: phone-spin .8s linear infinite` | `phone-spin var(--chrome-spin-duration) linear infinite` |
| App B `phone-drawer.css:4` | `transition: translate .22s ease-out` | `translate var(--chrome-duration) var(--chrome-ease)` |

Redundant `prefers-reduced-motion` blocks after the switch:

| File:line | Block | Note |
| --- | --- | --- |
| App A `app.css:214-216` | `.sync-spinner, .mac #refresh.spinning::before { animation: none }` | Stops spinning through the token. |
| App A `settings.css:190-192` | `.settings-switch::before { transition: none }` | Duration is `0s`. |
| App A `review.css:246` | `.pr-label-progress { animation: none }` | Stops spinning through the token. |
| App A `review.css:537` | `.phone-check-status.pending .ui-icon { animation: none }` | Stops spinning through the token. |
| App B `mac-toolbar.css:192` | `.mac-spinner { animation-duration: 3s }` | Replaced by a still spinner, as the guidance asks. |
| App B `style.css:43` | `#phone-connection.connecting::before { animation-duration: 3s }` | Same. |

Leave `review.css:1901` (`detail-loading-appear`, a `0s` delay that hides a loader for .4s) as it is: it is a delay, not movement. App A `app.css:931` and `932` (`transition: none` while swiping) stay. Load `tokens.css` before the app stylesheet and set `data-motion` where the WebView lacks the media feature.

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
import { createRowMenu, mountPhoneRowMenu, confirmAction, mountToolbarRefresh } from "glass-controls";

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

// Mount a Refresh button into a slot element. Other attributes pass through to the <button>.
// Without an icon, `label` is the button text.
const button = mountToolbarRefresh(slot, { "aria-label": "Refresh", icon: svg, onClick: refresh });
// busy: true spins the icon and sets aria-busy; reduced motion shows a still, dimmed icon.
```

Your app owns commands, permission checks, stale-target validation and native integration. The controls own rendering, keyboard navigation, focus restoration and dismissal.

## Contracts

`npm test` builds a self-contained bundle and runs the shared behaviour contracts in Chromium and WebKit:

```sh
npm ci
npx playwright install chromium webkit
npm test
```

`npm test` also renders `catalog.html` and writes a screenshot of every role, the menu and the confirmation, in light and dark and in default and solid, to `catalog/<browser>/*.png` (gitignored). It also writes `motion-default*.png` and `motion-reduced*.png` for the menu, the centered sheet, the phone sheet and a busy Refresh button.

The contracts also check that, with reduced motion emulated (media query and `data-motion`), a menu and a confirmation open and close at once with `0s` computed durations and unchanged focus.

Each scenario also fails on any `console.error` or uncaught page error. Apps test their own command wiring and native behaviour separately.

## Catalog

`npm run catalog` serves `catalog.html` with Vite. It shows each role over a busy background, the controls, a scroll-edge section (scroll edge, pressed fill, hairline, sizes and type), a Motion section and Reduce transparency and Reduce motion toggles. Follow the system light/dark setting.

## License

MIT. See [LICENSE](LICENSE).
