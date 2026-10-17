// Header navigation: turns .u-navbar's toggle into a disclosure for its list on a narrow header. Without the
// script the toggle stays hidden and the list is always visible. The toggle's words come from the markup.
// The menu closes on Escape (focus returns to the toggle), on a chosen link, on a press outside the navbar
// and when focus leaves it; nothing else moves focus.
register(
  "navbar",
  ".u-navbar",
  (nav, { listen, cleanups }) => {
    const toggle = nav.querySelector(".u-navbar__toggle");
    const list = nav.querySelector(".u-navbar__list");
    if (!toggle || !list) return;
    if (!list.id) list.id = `u-navbar-${Math.random().toString(36).slice(2)}`;
    toggle.setAttribute("aria-controls", list.id);
    const set = (open) => toggle.setAttribute("aria-expanded", String(open));
    const open = () => toggle.getAttribute("aria-expanded") === "true";
    set(false);
    listen(toggle, "click", () => set(!open()));
    listen(nav, "keydown", (event) => {
      if (event.key !== "Escape" || !open()) return;
      event.preventDefault();
      set(false);
      toggle.focus();
    });
    listen(list, "click", (event) => event.target.closest?.("a[href]") && set(false));
    listen(nav.ownerDocument, "pointerdown", (event) => open() && !nav.contains(event.target) && set(false));
    listen(nav, "focusout", (event) => open() && !nav.contains(event.relatedTarget) && set(false));
    toggle.hidden = false;
    cleanups.push(() => {
      set(false);
      toggle.hidden = true;
      delete nav.dataset.uReady;
    });
    nav.dataset.uReady = "";
  },
  (nav) => {
    const toggle = nav.querySelector(".u-navbar__toggle");
    if (toggle) toggle.hidden = true;
  },
);
