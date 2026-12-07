# glass-controls

Row menus, confirmations and a toolbar Refresh button for Tauri apps whose UI is mostly plain JavaScript. The controls are Vue 3 components built on [Reka UI](https://reka-ui.com). A small mount API lets non-Vue code open them. `tokens.css` defines the shared chrome material and a solid high-contrast fallback.

The package ships source. Your app compiles it with Vite and `@vitejs/plugin-vue`, so the app keeps a single Vue runtime.

## Install

```sh
npm install vue reka-ui github:afitzgerald/glass-controls#v0.2.0
```

## Tokens

Load `tokens.css` before your own stylesheet. Each role is a set of variables:

| Role | Use | Variables |
| --- | --- | --- |
| Control group | Persistent actions and destinations: toolbars, tab bars | `--control-group-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `selected` (and `solid`, the opaque base) |
| Popover | Transient choices: menus, popovers | `--popover-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `selected` |
| Sheet | Modal panels over a scrim: dialogs, settings and create sheets, confirmations, phone bottom sheets | `--sheet-` `fill`, `fg`, `border`, `radius`, `shadow`, `blur`, `scrim`, `radius-phone` (top corners of a bottom sheet), `scrim-phone` (and `solid`) |
| State | Every focusable or disableable control | `--chrome-focus` (colour), `--chrome-focus-width`, `--chrome-focus-offset`, `--chrome-hover`, `--chrome-disabled-opacity` |

Content that people read or edit, such as diffs, terminals and forms, keeps its own opaque background. Don't use these tokens for it.

The solid fallback makes fills opaque, strengthens borders and scrims, thickens the focus ring and removes the backdrop filter. It applies under `prefers-reduced-transparency: reduce`, `prefers-contrast: more` or `forced-colors: active`, and when the page sets `<html data-chrome="solid">`. Forced colors also maps every token to a system colour. Set the attribute yourself in WebViews that don't expose the media features.

Rules that keep their own colours can still follow the fallback. Use these hooks:

```css
background: color-mix(in srgb, var(--panel) var(--chrome-mix, 88%), transparent);
backdrop-filter: var(--chrome-nofilter, blur(20px));
border: 1px solid var(--chrome-edge, #8886);
```

Use `light-dark()`-compatible colour schemes: set `color-scheme: light dark`, or a single scheme, on the root.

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
```

Your app owns commands, permission checks, stale-target validation and native integration. The controls own rendering, keyboard navigation, focus restoration and dismissal.

## Contracts

`npm test` builds a self-contained bundle and runs the shared behaviour contracts in Chromium and WebKit:

```sh
npm ci
npx playwright install chromium webkit
npm test
```

`npm test` also renders `catalog.html` and writes a screenshot of every role, the menu and the confirmation, in light and dark and in default and solid, to `catalog/<browser>/*.png` (gitignored).

Each scenario also fails on any `console.error` or uncaught page error. Apps test their own command wiring and native behaviour separately.

## Catalog

`npm run catalog` serves `catalog.html` with Vite. It shows each role over a busy background, the controls, and a Reduce transparency toggle. Follow the system light/dark setting.

## License

MIT. See [LICENSE](LICENSE).
