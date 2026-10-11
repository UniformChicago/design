// Uniform string catalog. Every user-visible string the kit's scripts write has an English default and a
// key (for example "stepper.counter"). A page supplies any language without forking the kit:
//   UniformStrings.add("fr", { "stepper.continue": "Continuer", "collection.count": { one: "{count} fiche", other: "{count} fiches" } });
// A script looks a key up in this order: the mount's own `strings` option, the registered language for the
// nearest [lang] (fr-CA, then fr), then its English default. Load this file first; every behavior file also
// works without it and then uses its built-in English.
(function (root) {
  // Loading the catalog twice, or after a page set one up, keeps the languages already registered.
  if (root.UniformStrings) return;
  const english = {}; // key -> English default, registered by the kit's scripts through define()
  const languages = new Map(); // lower-case language tag -> { key: string | { one, other, … } }

  // The page locale: an explicit override, else the nearest [lang], else the document's, else English.
  const locale = (scope, override) => {
    const found =
      override ||
      scope?.closest?.("[lang]:not([lang=''])")?.lang ||
      scope?.documentElement?.lang ||
      root.document?.documentElement?.lang;
    try {
      return Intl.getCanonicalLocales(found || "en")[0];
    } catch {
      return "en";
    }
  };
  // fr-CA -> fr-ca, fr: from the most specific registered language to the base language.
  const chain = (tag) => {
    const parts = tag
      .toLowerCase()
      .split(/-[a-wyz0-9]-/)[0]
      .split("-");
    const tags = [];
    for (; parts.length; parts.pop()) tags.push(parts.join("-"));
    return tags;
  };
  const check = (key, value) => {
    const forms =
      typeof value === "string" ? [value] : value && typeof value === "object" && Object.values(value);
    if (!forms || !forms.length || !forms.every((form) => typeof form === "string"))
      throw new TypeError(`Strings: "${key}" must be a string or an object of plural forms`);
  };
  const plain = (entries) => {
    if (!entries || typeof entries !== "object") throw new TypeError("Strings: expected an object of keys");
    for (const [key, value] of Object.entries(entries)) check(key, value);
    return entries;
  };

  const numbers = new Map();
  const rules = new Map();
  const memo = (cache, tag, make) => {
    if (!cache.has(tag)) cache.set(tag, make(tag));
    return cache.get(tag);
  };

  // Returns t(key, values). A value that is a number is formatted for the language of the string it fills;
  // `count` also selects the plural form. {name} marks a placeholder; a missing value fills as empty.
  function translator(scope, { locale: override, strings, defaults } = {}) {
    const page = locale(scope, override);
    const find = (key) => {
      if (strings && strings[key] !== undefined) return [strings[key], page];
      for (const tag of chain(page)) {
        const value = languages.get(tag)?.[key];
        if (value !== undefined) return [value, tag];
      }
      return [english[key] ?? defaults?.[key], "en"];
    };
    const t = (key, values = {}) => {
      let [text, tag] = find(key);
      if (text === undefined) return key;
      tag = Intl.getCanonicalLocales(tag)[0];
      if (typeof text === "object") {
        const category = memo(rules, tag, (name) => new Intl.PluralRules(name)).select(Number(values.count));
        text = text[category] ?? text.other ?? Object.values(text)[0];
      }
      return text.replace(/\{(\w+)\}/g, (_, name) => {
        const value = values[name];
        if (typeof value === "number")
          return memo(numbers, tag, (n) => new Intl.NumberFormat(n)).format(value);
        return value ?? "";
      });
    };
    t.locale = page;
    return t;
  }

  root.UniformStrings = Object.freeze({
    // Registers (or extends) a language. Call it before mounting a component; a mount reads the catalog once.
    add(tag, overrides) {
      const key = chain(Intl.getCanonicalLocales(tag)[0])[0];
      languages.set(key, { ...languages.get(key), ...plain(overrides) });
    },
    // The kit's scripts register their English defaults here when they load.
    define(defaults) {
      Object.assign(english, plain(defaults));
    },
    // Every English default registered so far, as a copy an adopter can translate.
    catalog: () => structuredClone(english),
    // The keys a language still lacks and the keys it has that no script uses (usually typos).
    audit(tag) {
      const own = languages.get(chain(Intl.getCanonicalLocales(tag)[0])[0]) ?? {};
      return {
        missing: Object.keys(english).filter((key) => !(key in own)),
        unknown: Object.keys(own).filter((key) => !(key in english)),
      };
    },
    locale,
    translator,
  });
})(globalThis);
