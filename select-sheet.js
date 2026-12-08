// Android draws its own unstyled dialog for every <select>. These let an app show its own sheet
// instead. selectChoices describes a select: its accessible name and its options in groups, each
// with a `pick()` that dispatches the input and change events a native pick would, so the code that
// owns the select needs no changes. interceptSelects calls `open(select)` in place of the native
// popup, on a tap or on Space or Enter.

// aria-label, then aria-labelledby, then the wrapping label minus the select (its text includes every option).
function nameOf(select) {
  const labelled = select.getAttribute("aria-labelledby");
  const own = select.labels?.[0] && [...select.labels[0].childNodes]
    .filter(node => node !== select && !node.contains?.(select)).map(node => node.textContent).join("").trim();
  return select.getAttribute("aria-label") || (labelled && document.getElementById(labelled)?.textContent.trim()) ||
    own || select.name || "Choose";
}

function choice(select, option) {
  return { label: option.textContent, selected: option.selected, disabled: option.disabled, pick() {
    if (select.value === option.value) return;
    select.value = option.value;
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  } };
}

export function selectChoices(select) {
  const groups = [];
  let loose = null;
  for (const child of select.children) {
    // A required select's empty "choose one" option is a prompt, not a choice.
    if (child.hidden || (select.required && child.tagName === "OPTION" && !child.value)) continue;
    if (child.tagName === "OPTGROUP") {
      const options = [...child.children].filter(option => !option.hidden);
      if (options.length) groups.push({ label: child.label, choices: options.map(option => choice(select, option)) });
      loose = null;
    } else {
      if (!loose) groups.push(loose = { label: "", choices: [] });
      loose.choices.push(choice(select, child));
    }
  }
  return { title: nameOf(select), groups };
}

export function interceptSelects(open, { root = document, signal } = {}) {
  const options = { capture: true, signal };
  const pickable = target => {
    const select = target.closest?.("select");
    return select && !select.disabled && !select.multiple ? select : null;
  };
  // The native popup opens on the press; cancel it there and open the sheet on the tap.
  root.addEventListener("mousedown", event => { if (pickable(event.target)) event.preventDefault(); }, options);
  root.addEventListener("click", event => {
    const select = pickable(event.target);
    if (!select) return;
    event.preventDefault();
    open(select);
  }, options);
  // Keyboard users keep the select's own behaviour; Space and Enter open the sheet too.
  root.addEventListener("keydown", event => {
    const select = pickable(event.target);
    if (!select || (event.key !== " " && event.key !== "Enter")) return;
    event.preventDefault();
    open(select);
  }, options);
}
