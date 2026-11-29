(function (root) {
  const guard = (name, fn, undo) =>
    function (...args) {
      const fail = (error) => {
        const list = (globalThis.UniformErrors ??= []);
        if (!list.some((e) => e.component == name && e.error?.name == error?.name)) {
          console.error(`Uniform: ${name} failed`, error);
          list.push({ component: name, error });
        }
        try {
          undo?.(...args);
        } catch {}
      };
      try {
        const result = fn.apply(this, args);
        return result?.then ? result.catch(fail) : result;
      } catch (error) {
        fail(error);
      }
    };
  const script = globalThis.document?.currentScript?.src;
  if (
    script &&
    (/[?&]u-debug(=|&|$)/.test(location.search) || globalThis.document.documentElement.dataset.uDebug != null)
  )
    import(new URL("../debug.js", script));
  const EN = {};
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
  const mounted = new Map();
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
})(globalThis);
