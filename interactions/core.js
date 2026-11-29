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
  // Scopes mounted and not yet disposed, each with its mount context.
  const mounted = new Map();
  // Sets up each match of one part on its own: one that throws is reported, its listeners are removed and
  // `undo` restores its script-free state, and the rest still mount.
  const attach = ([name, selector, setup, undo], context) =>
    [
      ...(context.scope.matches?.(selector) ? [context.scope] : []),
      ...context.scope.querySelectorAll(selector),
    ].forEach((element) => {
      const mark = context.cleanups.length;
      guard(name, setup, () => {
        context.cleanups.splice(mark).forEach((fn) => fn());
        undo?.(element);
      })(element, context);
    });
  // Each behavior adds its strings, registers a setup for its selector and may add to the public API. A part
  // registered after a scope was mounted (its own file, loaded late) sets up in that scope at once.
  const parts = [];
  const register = (...part) => {
    parts.push(part);
    for (const [context] of mounted.values()) attach(part, context);
  };
  const strings = (entries) => {
    Object.assign(EN, entries);
    root.UniformStrings?.define(entries);
  };
  const api = {};
  // parts:inject
  function mount(scope = document, options = {}) {
    if (mounted.has(scope)) return mounted.get(scope)[1];
    const cleanups = [];
    const listen = (target, event, fn, listenerOptions) => {
      const handler = guard("interactions", fn);
      target.addEventListener(event, handler, listenerOptions);
      cleanups.push(() => target.removeEventListener(event, handler, listenerOptions));
    };
    const context = { scope, options, listen, cleanups };
    const dispose = () => {
      cleanups.forEach((fn) => fn());
      mounted.delete(scope);
    };
    for (const part of parts) attach(part, context);
    mounted.set(scope, [context, dispose]);
    return dispose;
  }
  // bundle:begin  dist/interactions.js: every part is above, so the API is complete and frozen.
  root.UniformInteractions = Object.freeze({ mount, ...api });
  // bundle:end
  // split:begin  dist/behaviors/core.js: each part is its own file, loaded after this one, that hands its body
  // to the hook below; the hook runs it in this scope and publishes what it added to api as read-only members.
  // A second copy of this file leaves the first in place, so parts already loaded keep working.
  const HOOK = Symbol.for("uniform.part");
  if (!root.UniformInteractions?.[HOOK]) {
    const face = {};
    const publish = (members) => {
      for (const [key, value] of Object.entries(members))
        if (!(key in face)) Object.defineProperty(face, key, { value, enumerable: true });
    };
    publish({ mount });
    Object.defineProperty(face, HOOK, {
      value: (body) => {
        body(guard, translate, register, strings, api);
        publish(api);
      },
    });
    root.UniformInteractions = face;
  }
  // split:end
})(globalThis);
