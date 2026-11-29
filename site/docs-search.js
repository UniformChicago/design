// Site search for the docs: no dependency, no inline styles, no eval, no WebAssembly. It loads one small JSON
// index (docs/search.json, generated from the catalog and the docs-home keywords), scores it in the page and
// draws grouped results with textContent. "/" focuses the search; arrows and Enter pick a result.
// Without this script the forms stay hidden and the "Documentation" link (the /docs/ list) is the way in.
const forms = [...document.querySelectorAll("[data-s-search]")];
let shortcutFocus = null;
const FILLER = new Set(
  "a an and are at can do does for from get how i in is it make me my of on or show the to use want with".split(
    " ",
  ),
);
const words = (query) =>
  query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !FILLER.has(w));
const stem = (w) => (w.length > 3 ? w.replace(/s$/, "") : w);

let index = null;
let loading = null;
const load = (url) =>
  (loading ??= fetch(url)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((data) => (index = data.records))
    .catch(() => {
      loading = null;
      return null;
    }));

// Score one record: every query word that appears counts; where it appears decides the order.
const score = (record, terms, phrase) => {
  const title = record.t.toLowerCase();
  let matched = 0;
  let points = 0;
  for (const raw of terms) {
    const w = stem(raw);
    const inTitle = title.includes(w);
    const inKeys = record.k.includes(w);
    const inText = record.d.toLowerCase().includes(w);
    if (!inTitle && !inKeys && !inText) continue;
    matched++;
    points += inTitle ? (title.split(/\W+/).some((t) => t.startsWith(w)) ? 8 : 5) : inKeys ? 3 : 1;
  }
  if (terms.length > 1 && (record.k.includes(phrase) || title.includes(phrase))) points += 10;
  return { matched, points };
};
const search = (query) => {
  const terms = words(query);
  if (!terms.length || !index) return [];
  const phrase = terms.join(" ");
  const scored = index
    .map((record) => ({ record, ...score(record, terms, phrase) }))
    .filter((r) => r.matched);
  const best = Math.max(0, ...scored.map((r) => r.matched));
  return scored
    .filter((r) => r.matched === best)
    .sort((a, b) => b.points - a.points)
    .slice(0, 8)
    .map((r) => r.record);
};

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

for (const form of forms) {
  const input = form.querySelector("[data-s-search-input]");
  const list = form.querySelector("[role=listbox]");
  const status = form.querySelector("[data-s-search-status]");
  const indexUrl = new URL(form.dataset.sSearch, location.href);
  const root = new URL("../", indexUrl);
  let options = [];
  let active = -1;
  form.hidden = false;
  document.documentElement.dataset.sSearch = "on";

  const setActive = (n) => {
    active = options.length ? (n + options.length) % options.length : -1;
    options.forEach((o, i) => o.setAttribute("aria-selected", String(i === active)));
    if (active >= 0) {
      input.setAttribute("aria-activedescendant", options[active].id);
      options[active].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  };
  const render = () => {
    const query = input.value.trim();
    list.textContent = "";
    options = [];
    if (!query) {
      status.textContent = "";
      return close();
    }
    if (!index) {
      const none = el("li", "s-results__none", "Search is unavailable. Try again or open Documentation.");
      none.setAttribute("role", "presentation");
      list.append(none);
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      input.removeAttribute("aria-activedescendant");
      status.textContent = "Search could not load. Try typing again.";
      return;
    }
    const found = search(query);
    if (!found.length) {
      const none = el("li", "s-results__none", "Nothing matches. Try another word, such as status or photo.");
      none.setAttribute("role", "presentation");
      list.append(none);
    }
    found.forEach((record, i) => {
      const group = el("li", "s-results__group");
      group.setAttribute("role", "group");
      group.setAttribute("aria-labelledby", `${list.id}-g${i}`);
      const add = (href, name, note, suffix) => {
        const a = el("a", "s-results__option");
        a.href = href;
        a.id = `${list.id}-o${options.length}`;
        a.setAttribute("role", "option");
        a.setAttribute("aria-selected", "false");
        a.tabIndex = -1;
        a.append(el("span", "s-results__name", name), el("span", "s-results__note", note));
        a.addEventListener("mousemove", () => setActive(options.indexOf(a)));
        options.push(a);
        group.append(a);
        return a;
      };
      const label = el("span", "s-results__kind", record.g);
      label.id = `${list.id}-g${i}`;
      group.append(label);
      add(new URL(record.u, root).href, record.t, record.d);
      if (record.a) add(new URL(record.a, root).href, "On the components page", record.t);
      list.append(group);
    });
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    status.textContent = found.length
      ? `${found.length} ${found.length === 1 ? "page matches" : "pages match"}`
      : "No matches";
    setActive(options.length ? 0 : -1);
  };

  input.addEventListener("focus", () => load(indexUrl).then(() => input.value && render()), { once: true });
  input.addEventListener("input", () => load(indexUrl).then(render));
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (list.hidden) render();
      if (!options.length) return;
      event.preventDefault();
      setActive(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = options[active] ?? options[0];
      if (target) target.click();
    } else if (event.key === "Escape") {
      if (!list.hidden) {
        // The results take this Escape: the sheet or dialog around the search stays open.
        event.preventDefault();
        event.stopPropagation();
        close();
        if (shortcutFocus && !document.getElementById("s-contents")?.contains(input)) {
          shortcutFocus.focus({ preventScroll: true });
          shortcutFocus = null;
        }
      } else input.value = "";
    }
  });
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("focusout", (event) => {
    if (!form.contains(event.relatedTarget)) close();
  });
}

// Both shortcuts use the same search index and UI; on phones search lives in Contents.
const contents = document.getElementById("s-contents");
const visibleInput = () =>
  forms.map((f) => f.querySelector("[data-s-search-input]")).find((input) => input.offsetParent);
addEventListener(
  "keydown",
  (event) => {
    const command = event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) && !event.altKey;
    const slash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!command && !slash) return;
    if (event.target.closest?.("dialog[open]")) return;
    if (!command && event.target.closest?.("input, textarea, select, [contenteditable]")) return;
    if (slash && document.getElementById("ip-q")) return;
    if (!forms.length) return;
    // Handled here, so the docs home's own "/" (its sidebar filter) does not also run.
    event.preventDefault();
    event.stopImmediatePropagation();
    shortcutFocus = document.activeElement;
    const input = visibleInput();
    if (input) {
      input.focus();
      input.select();
      return;
    }
    globalThis.UniformInteractions?.sheet(contents, true);
    setTimeout(() => visibleInput()?.focus(), 80);
  },
  true,
);

// A phone's Contents sheet closes before a result in it is followed.
document.addEventListener("click", (event) => {
  const option = event.target.closest?.(".s-results__option");
  if (option && contents?.contains(option)) globalThis.UniformInteractions?.sheet(contents, false);
});

// Keep the current page in view in the scrolling sidebar.
{
  const side = document.querySelector(".s-side");
  const here = side?.querySelector("[aria-current=page]");
  if (side && here && side.offsetParent)
    side.scrollTop +=
      here.getBoundingClientRect().top - side.getBoundingClientRect().top - side.clientHeight / 2;
}
