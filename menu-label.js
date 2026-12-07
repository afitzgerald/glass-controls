function labelMenu(marker, { value }) {
  // With a virtual anchor there is no real trigger for Reka's aria-labelledby.
  const panel = marker.closest('[role="menu"]');
  panel.removeAttribute("aria-labelledby");
  panel.setAttribute("aria-label", value);
}

export const vMenuLabel = { mounted: labelMenu, updated: labelMenu };
