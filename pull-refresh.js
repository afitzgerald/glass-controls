// Pull down on a list at its top to refresh, as an iOS `.refreshable` list does. The list scrolls
// natively; this only watches the drag. `onHint({ height, ready })` reports the pull while it lasts
// and `{ height: 0 }` when it ends, so the app can draw its own hint.
export function bindPullRefresh(list, { refresh, isRefreshing = () => false, onHint, threshold = 70, signal }) {
  let start = null, ready = false, hinted = false;
  const hint = (height, now) => {
    hinted = height > 0;
    onHint?.({ height, ready: now });
  };
  const reset = () => {
    start = null;
    ready = false;
    if (hinted) hint(0, false);
  };
  list.addEventListener("touchstart", event => {
    reset();
    if (!isRefreshing() && list.scrollTop <= 0 && event.touches.length === 1) start = event.touches[0];
  }, { passive: true, signal });
  list.addEventListener("touchmove", event => {
    if (!start) return;
    if (event.touches.length !== 1) return reset();
    const { clientX, clientY } = event.touches[0];
    const pull = clientY - start.clientY;
    if (pull <= 0 || Math.abs(clientX - start.clientX) > pull || list.scrollTop > 0) return reset();
    ready = pull >= threshold;
    hint(Math.min(pull, threshold), ready);
  }, { passive: true, signal });
  list.addEventListener("touchend", () => {
    const shouldRefresh = ready && !isRefreshing();
    reset();
    if (shouldRefresh) refresh();
  }, { signal });
  list.addEventListener("touchcancel", reset, { signal });
}
