// Optional, dependency-free enhancements. No networking or automatic mounting on import.
(function (root) {
  // guard:inject
  // Every user-visible string this file writes. Add a language with UniformStrings.add(locale, { key: text })
  // or override a key for one mount with mount(scope, { strings }); markup attributes still win for the
  // stepper's final and busy labels.
  const EN = {};
  // The catalog when strings.js is loaded; otherwise the built-in English with the same placeholders and plurals.
  const translate = (element, options = {}) => {
    if (root.UniformStrings) return root.UniformStrings.translator(element, { ...options, defaults: EN });
    let lang = options.locale || element?.closest?.("[lang]")?.lang || "en";
    try {
      lang = Intl.getCanonicalLocales(lang)[0];
    } catch {
      lang = "en";
    }
    const t = (key, values = {}) => {
      let text = options.strings?.[key] ?? EN[key];
      if (typeof text === "object")
        text = text[new Intl.PluralRules(lang).select(values.count)] ?? text.other;
      return text.replace(/\{(\w+)\}/g, (_, name) =>
        typeof values[name] === "number" ? values[name].toLocaleString(lang) : (values[name] ?? ""),
      );
    };
    t.locale = lang;
    return t;
  };
  // Each behavior below adds its strings, registers a setup for its selector and may add to the public API.
  const parts = [];
  const register = (name, selector, setup, undo) => parts.push([name, selector, setup, undo]);
  const strings = (entries) => Object.assign(EN, entries);
  const api = {};
  // parts:inject
  root.UniformStrings?.define(EN);
  const mounted = new WeakMap();
  function mount(scope = document, options = {}) {
    if (mounted.has(scope)) return mounted.get(scope);
    const cleanups = [];
    const listen = (target, event, fn) => {
      const handler = guard("interactions", fn);
      target.addEventListener(event, handler);
      cleanups.push(() => target.removeEventListener(event, handler));
    };
    const context = { scope, options, listen, cleanups };
    // Sets up each match on its own: one that throws is reported, its listeners are removed and `undo`
    // restores its script-free state, and the rest still mount.
    for (const [name, selector, setup, undo] of parts)
      scope.querySelectorAll(selector).forEach((element) => {
        const mark = cleanups.length;
        guard(name, setup, () => {
          cleanups.splice(mark).forEach((fn) => fn());
          undo?.(element);
        })(element, context);
      });
    const dispose = () => {
      cleanups.forEach((fn) => fn());
      mounted.delete(scope);
    };
    mounted.set(scope, dispose);
    return dispose;
  }
  root.UniformInteractions = Object.freeze({ mount, ...api });
})(globalThis);
