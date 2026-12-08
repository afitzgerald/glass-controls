// The iOS shells dispatch a `statusbartap` window event when the status bar is tapped. Scroll the
// scrolled pane under the middle of the screen back to the top, as a native scroll view does.
export function installStatusBarTap() {
  const scroll = () => {
    let node = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    while (node && !(node.scrollTop > 0)) node = node.parentElement;
    node?.scrollTo({ top: 0, behavior: "smooth" });
  };
  window.addEventListener("statusbartap", scroll);
  return () => window.removeEventListener("statusbartap", scroll);
}
