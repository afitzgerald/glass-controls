// Shrinks a floating tab bar while its content scrolls down and restores it on any scroll up or at the
// top: sets data-minimized on the bar. `threshold` is the scroll distance in one direction that counts.
export function bindTabBarMinimize(scroller, tabBar, { threshold = 8, signal } = {}) {
  let last = scroller.scrollTop;
  let travel = 0;
  scroller.addEventListener("scroll", () => {
    const top = scroller.scrollTop;
    const delta = top - last;
    last = top;
    // Keep travel in one direction; a reversal starts counting again.
    travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
    if (top <= 0 || travel < -threshold) delete tabBar.dataset.minimized;
    else if (travel > threshold) tabBar.dataset.minimized = "";
  }, { passive: true, signal });
}
