// Uniform debug mode: reports how the kit was set up, in the console, for the developer who is wiring it.
// It is not part of the core path. A kit script imports this file only when the page has data-u-debug on
// <html> or ?u-debug in its URL, so without the flag it is never requested. It reads the DOM and the
// stylesheets for setup problems and names them (classes, attributes, ids, string keys); it never prints
// record contents, form values or URLs. The words below are for developers and are not part of the
// user-facing string catalog. See docs/debugging.md.
// The build replaces null with the names renames.json lists, so the check needs no request.
const RENAMES = {"package":{"@uniform/design":"@uniformchicago/design"},"files":{"context-menu.css":"widgets.css","vendor/maplibre/maplibre-gl.css":"maplibre-gl.css"},"classes":{"u-table-detail":"u-table__detail","u-field-error":"u-field__error","u-app-nav":"u-app__nav","u-app-brand":"u-app__brand","u-app-brand-dark":"u-app__brand-dark","u-app-brand-light":"u-app__brand-light","u-app-utility":"u-app__utility","u-app-utility-label":"u-app__utility-label","u-desktop-nav":"u-app__desktop-nav","u-mobile-nav":"u-app__mobile-nav","u-shell-header-actions":"u-shell-header__actions","u-shell-icon":"u-icon-button","u-legend-color":"u-legend__swatch","u-calculator-breakdown":"u-calculator__breakdown","u-calc-input-wrapper":"u-calculator__input","u-calc-input-prefix":"u-calculator__prefix","u-calc-input-with-prefix":"u-calculator__control","u-calc-label-row":"u-calculator__label-row","u-calc-choice":"u-calculator__choice","u-calc-total-strong":"u-calculator__total","u-gallery-modal":"u-viewer","u-gallery-modal-content":"u-viewer__content","u-gallery-modal-close":"u-icon-button u-icon-button--overlay u-viewer__close","u-gallery-modal-nav":"u-icon-button u-icon-button--overlay u-viewer__nav","u-gallery-modal-prev":"u-viewer__nav--prev","u-gallery-modal-next":"u-viewer__nav--next","u-gallery-modal-caption":"u-viewer__caption","u-gallery-mobile":"u-viewer__stack","u-property-summary":"u-property","u-property-price":"u-property__price","u-property-overview":"u-property__overview","u-property-facts":"u-property__facts","u-property-gallery":"u-gallery","u-property-photos":"u-gallery__photos","u-property-thumbnail":"u-carousel","u-property-dismiss":"u-icon-button u-icon-button--overlay u-map__dismiss","u-map-layout":"u-map__layout","u-map-results":"u-map__results","u-map-surface":"u-map__surface","u-map-canvas":"u-map__canvas","u-map-selection":"u-map__selection","u-map-views":"u-map__views","u-map-toolbar":"u-map__toolbar","u-map-guide":"u-map__guide","u-map-review-controls":"u-map__review","u-map-card-select":"u-map-card__select","u-map-notice":"u-map-state","u-map-state-art":"u-map-state__art","u-map-state-block":"u-map-state__block","u-map-state-river":"u-map-state__river","u-map-state-markers":"u-map-state__markers","u-map-state-card":"u-map-state__card","u-map-state-icon":"u-map-state__icon","u-map-state-message":"u-map-state__message","u-map-state-actions":"u-map-state__actions","u-map-loading-track":"u-map-state__track","u-map-boundary":"u-geo-map__boundary","u-map-zoom":"u-geo-map__zoom","u-map-price":"u-map-marker","u-map-cluster":"u-map-marker--cluster","u-map-member-list":"u-map-members__list"},"classToAttribute":{"u-check--done":["data-u-state","done"],"u-check--progress":["data-u-state","progress"],"u-legend-item--excluded":["data-u-state","excluded"],"u-swipe-dismiss":["data-u-state","dismissing"],"u-legend-color--pi":["data-u-series","1"],"u-legend-color--taxes":["data-u-series","2"],"u-legend-color--hoa":["data-u-series","3"]},"removedClasses":["u-bar-chart-col","u-bar-chart-bar-wrap","u-bar","u-bar-chart-label","u-chart-center","u-map-water","u-map-park","u-map-road","u-map-label","u-donut-chart-segment","u-donut-chart-track","u-donut-chart-text","u-donut-chart-label","u-donut-chart"],"removedEvents":{"uniform:complete":"uniform:submit","uniform:complete-error":"uniform:submit-error"},"movedGlobals":{"UniformMapLibre.clusterPoints":"UniformMapList.grammar.clusterPoints"},"removedStrings":{"stepper.busy":"the busy submit button needs no string","stepper.error":"a failed step or submit shows validation.failed"},"attributes":{"data-theme":"data-u-theme","data-calculator":"data-u-calculator","data-state":"data-u-state","data-view":"data-u-view","data-selected":"data-u-selected","data-preview":"data-u-preview","data-obscured":"data-u-obscured","data-complete":"data-u-complete","data-columns":"data-u-columns","data-density":"data-u-card-size","data-property":"data-u-record","data-initial-property":"data-u-initial-record","data-share-url":"data-u-share-url","data-select":"data-u-select","data-pin":"data-u-pin","data-map-preview":"data-u-map-list","data-map-density":"data-u-map-card-size","data-map-*":"data-u-map-*","data-selection-*":"data-u-selection-*"},"customProperties":{"--progress":"--u-slider-progress","--u-bg":"--u-color-surface","--u-fg":"--u-color-on-surface","--u-muted":"--u-color-on-surface-muted","--u-link":"--u-color-link","--u-line":"--u-color-border","--u-surface":"--u-color-surface-raised","--u-hover":"--u-state-hover-layer","--u-ok":"--u-color-success","--u-warn":"--u-color-warning","--u-accent":"--u-color-brand","--u-button-bg":"--u-color-primary","--u-button-fg":"--u-color-on-primary","--u-night":"--u-color-scrim","--u-ink":"--u-color-on-surface","--u-paper":"--u-color-surface-raised","--u-slate":"--u-color-on-surface-muted","--u-mist":"--u-color-on-surface-muted","--u-signal":"--u-color-brand","--u-signal-on-dark":"--u-color-brand","--u-lake":"--u-color-link","--u-lake-light":"--u-color-link","--u-rule":"--u-color-border","--u-rule-dark":"--u-color-border"}};
const root = globalThis;
const doc = root.document;

if (doc && !root.UniformDebug) {
  // Each kind of problem: the group title and the one-line fix shown inside it.
  const KINDS = {
    error: [
      "A kit component failed",
      "The page keeps its no-script state where it can. The console.error above has the stack.",
    ],
    stylesheet: [
      "The kit stylesheet is missing",
      "Link design.css (or core.css plus the modules you use) before the scripts run.",
    ],
    markup: [
      "Required markup is missing",
      "Add the missing elements or attributes the pattern needs, or remove the attribute that asks for the behavior.",
    ],
    script: [
      "A behavior is not mounted",
      "Load the script and call its mount() (or connect()) after the markup exists; run UniformDebug.scan() after a late mount.",
    ],
    dependency: ["A script is missing its dependency", "Load the dependency before this script."],
    fields: [
      "Map list records use their own attributes",
      "Pass mount(root, { fields }) so the list reads your record attributes.",
    ],
    strings: [
      "Strings are missing for the page language",
      "Register every key with UniformStrings.add(lang, { key: text }); UniformStrings.audit(lang) lists them.",
    ],
    ids: [
      "Duplicate ids the kit relies on",
      "Give each element a unique id; the kit finds its targets by id.",
    ],
    scrollLock: [
      "data-u-scroll-lock is not on a dialog",
      "Only a modal dialog or a sheet locks scrolling; move the attribute or remove it.",
    ],
    renames: [
      "Pre-1.0 names are still in use",
      "Replace each name with the one shown. renames.json lists every change.",
    ],
    skipped: ["A check was skipped", "Nothing is wrong with the page; the named check could not run."],
  };
  const found = new Map(); // kind -> Set of lines
  const printed = new Map();
  const add = (kind, line) => {
    if (!found.has(kind)) found.set(kind, new Set());
    found.get(kind).add(line);
  };
  const all = (selector, scope = doc) => [...scope.querySelectorAll(selector)];
  const list = (names, limit = 12) =>
    names.slice(0, limit).join(", ") + (names.length > limit ? `, and ${names.length - limit} more` : "");
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function flush() {
    for (const [kind, lines] of found) {
      const seen = printed.get(kind) ?? new Set();
      const fresh = [...lines].filter((line) => !seen.has(line));
      if (!fresh.length) continue;
      printed.set(kind, new Set([...seen, ...fresh]));
      const [title, hint] = KINDS[kind];
      console.groupCollapsed(`Uniform: ${title} (${plural(fresh.length, "item")})`);
      for (const line of fresh) console.log(`Uniform: ${line}`);
      console.log(`Uniform: fix: ${hint}`);
      console.groupEnd();
    }
  }

  // Stylesheets: tokens present, every kit block used in the page styled, and (below) old names.
  const sheets = () => {
    const readable = [];
    let blocked = false;
    for (const sheet of doc.styleSheets) {
      // The shipped migration stylesheet declares the old names on purpose.
      if (/(^|\/)compat\.css$/.test((sheet.href ?? "").split(/[?#]/)[0])) continue;
      try {
        readable.push([...sheet.cssRules].map((rule) => rule.cssText).join("\n"));
      } catch {
        blocked = true; // a cross-origin stylesheet without CORS cannot be read
      }
    }
    return { text: readable.join("\n"), blocked };
  };
  function checkStyles(css) {
    if (!getComputedStyle(doc.documentElement).getPropertyValue("--u-color-surface").trim())
      add(
        "stylesheet",
        "no kit tokens are defined on <html>: tokens.css, vars.css or design.css is not loaded",
      );
    if (css.blocked) return;
    const defined = new Set(css.text.match(/\.u-[a-z0-9]+(?:-[a-z0-9]+)*/g)?.map((name) => name.slice(1)));
    const used = new Set();
    for (const element of all("[class]"))
      for (const name of element.classList)
        if (/^u-[a-z0-9]+(?:-[a-z0-9]+)*/.test(name)) used.add(name.match(/^u-[a-z0-9]+(?:-[a-z0-9]+)*/)[0]);
    const unstyled = [...used].filter((name) => !defined.has(name));
    if (unstyled.length)
      add(
        "stylesheet",
        `no loaded stylesheet styles these kit classes: ${list(unstyled.map((name) => `.${name}`))}`,
      );
  }

  // Required markup per behavior, from the behavior files' own queries.
  const NEEDS = {
    "[data-u-stepper]": ["[data-u-step]", "[data-u-next]", "[data-u-back]", "[data-u-step-count]"],
    "[data-u-collection]": [
      "[data-u-search]",
      "[data-u-filter]",
      "[data-u-clear]",
      "[data-u-count]",
      "[data-u-empty]",
      "[data-u-results]",
    ],
    "[data-u-map-list]": [
      ".u-map__layout",
      ".u-map__results",
      ".u-map__surface",
      ".u-map__selection",
      "[data-u-map-filter]",
      "[data-u-map-selection]",
      "[data-u-map-notice]",
      "[data-u-map-notice-title]",
      "[data-u-map-notice-copy]",
      "[data-u-map-retry]",
      "[data-u-map-announcement]",
    ],
  };
  const CALCULATOR_IDS = [
    "calc-price",
    "calc-rate",
    "calc-hoa-input",
    "calc-tax-rate",
    "calc-insurance",
    "calc-pmi-rate",
    "calc-down",
    "calc-term",
    "calc-taxes",
    "calc-down-percent",
    "calc-payment",
  ];
  function checkMarkup() {
    for (const [selector, needs] of Object.entries(NEEDS))
      for (const [index, element] of all(selector).entries()) {
        const missing = needs.filter((need) => !element.querySelector(need));
        if (missing.length) add("markup", `${selector} #${index + 1} has no ${list(missing)}`);
      }
    for (const [index, element] of all("[data-u-calculator]").entries()) {
      const missing = CALCULATOR_IDS.filter((id) => !element.querySelector(`#${id}`));
      if (missing.length)
        add("markup", `[data-u-calculator] #${index + 1} has no element with id ${list(missing)}`);
    }
    for (const trigger of all("[data-u-dialog-open]")) {
      const target = doc.getElementById(trigger.dataset.uDialogOpen);
      if (!target || target.localName !== "dialog")
        add("markup", `[data-u-dialog-open="${trigger.dataset.uDialogOpen}"] has no <dialog> with that id`);
    }
    for (const trigger of all("[data-u-context-menu]")) {
      const target = doc.getElementById(trigger.dataset.uContextMenu);
      if (!target || !target.querySelector('[role="menuitem"]'))
        add(
          "markup",
          `[data-u-context-menu="${trigger.dataset.uContextMenu}"] has no menu with that id and role="menuitem" items`,
        );
    }
    for (const field of all("[data-u-file]")) {
      const ids = (field.getAttribute("aria-describedby") || "").split(/\s+/);
      if (!ids.some((id) => doc.getElementById(id)?.getAttribute("role") === "status"))
        add("markup", '[data-u-file] has no aria-describedby pointing at a role="status" element');
    }
    for (const element of all("[data-u-scroll-lock]"))
      if (element.localName !== "dialog" && !element.matches(".u-map__selection,.u-sheet"))
        add("scrollLock", `<${element.localName}> carries data-u-scroll-lock`);
  }

  // The behavior markup is on the page; is the script there, and has it mounted?
  function checkScripts() {
    const needs = (selector, global, file, mounted) => {
      const elements = all(selector);
      if (!elements.length) return;
      if (!root[global]) return add("script", `${selector} is on the page but ${file} is not loaded`);
      if (mounted && elements.some((element) => !mounted(element)))
        add("script", `${selector} is on the page but ${global} has not mounted it`);
    };
    needs("[data-u-stepper]", "UniformInteractions", "interactions.js", (form) =>
      form.hasAttribute("data-u-ready"),
    );
    needs(
      "[data-u-collection], [data-u-file], [data-u-dialog-open]",
      "UniformInteractions",
      "interactions.js",
    );
    needs("[data-u-context-menu]", "UniformContextMenu", "context-menu.js", (trigger) =>
      trigger.hasAttribute("aria-haspopup"),
    );
    needs("[data-u-calculator]", "UniformCalculator", "calculator.js");
    needs("[data-u-map-list]", "UniformMapList", "map-list.js");
    if (all("[data-u-calculator]").length && root.UniformCalculator && !root.UniformFormat)
      add("dependency", "calculator.js needs format.js (UniformFormat) loaded before it");
    // Numeric fields of a validated form are parsed by format.js; without it they get only the browser's checks.
    if (all("[data-u-validate] [data-u-number]").length && !root.UniformFormat)
      add("dependency", "data-u-number fields need format.js (UniformFormat) to be parsed and validated");
  }

  // A map list whose cards carry attributes of their own and none of the default record fields.
  const DEFAULT_FIELDS = ["kind", "area", "description", "review", "lat", "lng"].map(
    (name) => `data-${name}`,
  );
  function checkFields() {
    for (const [index, scope] of all("[data-u-map-list]").entries()) {
      const cards = all("[data-u-record]", scope);
      const names = new Set(
        cards.flatMap((card) => card.getAttributeNames()).filter((name) => /^data-(?!u-)/.test(name)),
      );
      if (names.size && !DEFAULT_FIELDS.some((name) => names.has(name)))
        add(
          "fields",
          `[data-u-map-list] #${index + 1}: cards carry ${list([...names])} but none of ${DEFAULT_FIELDS.join(", ")}`,
        );
    }
  }

  // Languages registered with UniformStrings.add() should cover every key the loaded scripts use.
  function checkStrings() {
    const strings = root.UniformStrings;
    if (!strings) return;
    const total = Object.keys(strings.catalog()).length;
    const tags = new Set([strings.locale(doc), ...all("[lang]").map((element) => element.lang)]);
    const audits = [];
    for (const raw of tags) {
      let tag;
      try {
        tag = Intl.getCanonicalLocales(raw)[0];
      } catch {
        continue;
      }
      if (!tag || tag.split("-")[0] === "en") continue;
      const best = [tag, tag.split("-")[0]]
        .map((name) => ({ name, ...strings.audit(name) }))
        .sort((a, b) => a.missing.length - b.missing.length)[0];
      audits.push({ tag, ...best, own: total - best.missing.length });
    }
    const registered = audits.some((audit) => audit.own > 0);
    for (const audit of audits) {
      if (audit.own > 0 && audit.missing.length)
        add(
          "strings",
          `lang "${audit.tag}" lacks ${plural(audit.missing.length, "key")}: ${list(audit.missing)}`,
        );
      if (audit.unknown.length)
        add(
          "strings",
          `lang "${audit.tag}" has ${plural(audit.unknown.length, "key")} no script uses (typos?): ${list(audit.unknown)}`,
        );
      if (!audit.own && registered)
        add("strings", `lang "${audit.tag}" has no strings registered, so its text shows in English`);
    }
  }

  // Ids that behavior finds its targets by must be unique.
  function checkIds() {
    const counts = new Map();
    for (const element of all("[id]")) counts.set(element.id, (counts.get(element.id) ?? 0) + 1);
    const relied = new Set();
    for (const trigger of all("[data-u-dialog-open]")) relied.add(trigger.dataset.uDialogOpen);
    for (const trigger of all("[data-u-context-menu]")) relied.add(trigger.dataset.uContextMenu);
    for (const field of all("[data-u-file]"))
      for (const id of (field.getAttribute("aria-describedby") || "").split(/\s+/)) relied.add(id);
    for (const element of all("[data-u-calculator]")) for (const id of CALCULATOR_IDS) relied.add(id);
    for (const id of relied)
      if (id && counts.get(id) > 1) add("ids", `id "${id}" is used ${counts.get(id)} times`);
  }

  // Names renames.json lists, still in the DOM or in a stylesheet.
  function checkRenames(css) {
    const renames = RENAMES;
    if (!renames)
      return add("skipped", "the pre-1.0 name check needs the built debug.js, which carries the list");
    const classes = new Map(Object.entries(renames.classes ?? {}));
    for (const [name, [attribute, value]] of Object.entries(renames.classToAttribute ?? {}))
      classes.set(name, `${attribute}="${value}"`);
    for (const name of renames.removedClasses ?? []) classes.set(name, "(removed)");
    const attributes = new Map(Object.entries(renames.attributes ?? {}));
    const prefixes = [...attributes.keys()]
      .filter((name) => name.endsWith("*"))
      .map((name) => name.slice(0, -1));
    const elements = all("*");
    const tally = (map, name) => map.set(name, (map.get(name) ?? 0) + 1);
    const classHits = new Map();
    const attributeHits = new Map();
    for (const element of elements) {
      for (const name of element.classList) if (classes.has(name)) tally(classHits, name);
      for (const name of element.getAttributeNames()) {
        if (attributes.has(name)) tally(attributeHits, name);
        else if (prefixes.some((prefix) => name.startsWith(prefix))) tally(attributeHits, name);
      }
    }
    const newName = (name) =>
      attributes.get(name) ?? attributes.get(`${prefixes.find((prefix) => name.startsWith(prefix))}*`);
    for (const [name, n] of classHits)
      add("renames", `class .${name} on ${plural(n, "element")} is now ${classes.get(name)}`);
    for (const [name, n] of attributeHits)
      add("renames", `attribute ${name} on ${plural(n, "element")} is now ${newName(name)}`);
    for (const [name, replacement] of classes)
      if (css.text.includes(`.${name}`) && new RegExp(`\\.${name}(?![\\w-])`).test(css.text))
        add("renames", `a stylesheet selects .${name}, now ${replacement}`);
    for (const [name, replacement] of Object.entries(renames.customProperties ?? {}))
      if (new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(css.text))
        add("renames", `a stylesheet uses ${name}, now ${replacement}`);
    if (css.blocked)
      add("skipped", "a cross-origin stylesheet could not be read, so it was not checked for old names");
  }

  // Failures the kit isolated (see guard in every behavior file): public as UniformErrors.
  function checkErrors() {
    const errors = (root.UniformErrors = root.UniformErrors ?? []);
    for (const { component, error } of errors) add("error", `${component}: ${error?.name ?? "Error"}`);
    if (!errors.debugging) {
      errors.debugging = true;
      const push = errors.push;
      Object.defineProperty(errors, "push", {
        value(...items) {
          const result = push.apply(this, items);
          for (const { component, error } of items) add("error", `${component}: ${error?.name ?? "Error"}`);
          flush();
          return result;
        },
      });
    }
  }

  async function scan() {
    found.clear();
    printed.clear();
    const css = sheets();
    checkErrors();
    checkStyles(css);
    checkMarkup();
    checkScripts();
    checkFields();
    checkStrings();
    checkIds();
    checkRenames(css);
    flush();
    return [...found].map(([kind, lines]) => ({ kind, items: [...lines] }));
  }

  const ready = new Promise((resolve) => {
    const start = () => setTimeout(() => resolve(scan()), 0);
    if (doc.readyState === "complete") start();
    else root.addEventListener("load", start, { once: true });
  });
  root.UniformDebug = Object.freeze({
    scan,
    ready,
    problems: () => [...found].map(([kind, lines]) => ({ kind, items: [...lines] })),
  });
}
