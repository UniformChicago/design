// Payment calculator: the behavior behind the calculator pattern. Every figure is an example the adopter
// replaces; nothing here is a quote. Load format.js first (UniformFormat), and strings.js before this script to
// add languages. Numbers, money and percentages come from UniformFormat in the page locale; every word comes
// from the string catalog. Elements with [data-u-calculator] connect themselves; UniformCalculator.connect(root,
// { locale, strings }) connects one by hand.
(function (root) {
  // guard:begin (kept equal in every behavior file; see docs/debugging.md)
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
    import(new URL("debug.js", script));
  // guard:end
  // Every user-visible word this script writes, with an English default. An adopter overrides any of them with
  // connect(root, { strings }), with window.UniformCalculatorStrings before this script runs, or for a whole
  // language with UniformStrings.add(locale, { "calculator.invalid": "…" }).
  const defaultStrings = {
    empty: "Enter a value.",
    invalid: "That is not a number we can read. Enter it like {example}.",
    ambiguous: "This could be read two ways. Enter it like {example}.",
    range: "Enter a value from {min} to {max}.",
    downPayment: "{percent} ({amount})",
    loanTerms: "{rate} over {term}, {loan} borrowed",
    taxRate: "{rate} of the home price per year",
    insurance: "{amount} per year",
    notIncluded: "Not included",
    pmiApplied: "{rate} of the loan per year, because the down payment is under {threshold}",
    pmiNotApplied: "Not applied, because the down payment is {threshold} or more",
    hoa: "{amount} per month, as entered",
    priceAbove: "Enter a price above {amount}.",
    noLoan: "No loan needed",
    zeroRate: "0% rate: the payment includes no interest.",
    highRate: "Unusually high rate; check it.",
    blocked: "Add {field} to see your payment.",
    "field.price": "a home price",
    "field.rate": "an interest rate",
    "field.hoa": "an HOA amount",
    "field.taxRate": "a property tax rate",
    "field.insurance": "an insurance amount",
    "field.pmiRate": "a mortgage insurance rate",
  };

  // Mortgage insurance is charged while the down payment is under this share of the price.
  const PMI_THRESHOLD_PERCENT = 20;

  const EN = Object.fromEntries(
    Object.entries(defaultStrings).map(([key, text]) => [`calculator.${key}`, text]),
  );
  root.UniformStrings?.define(EN);
  // The catalog when strings.js is loaded; otherwise the built-in English. Overrides take the short names above
  // or the full catalog keys.
  const translate = (element, locale, overrides) => {
    const strings = Object.fromEntries(
      Object.entries(overrides).map(([key, text]) => [key.includes(".") ? key : `calculator.${key}`, text]),
    );
    if (root.UniformStrings)
      return root.UniformStrings.translator(element, { locale, strings, defaults: EN });
    return (key, values = {}) =>
      (strings[key] ?? EN[key]).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  };
  const parseNumber = (text, ...args) =>
    root.UniformFormat.parseNumber(String(text).replace(/^\s*\$|%\s*$/g, ""), ...args);

  function monthlyPayment(principal, annualRate, years) {
    const finite = (value) => (Number.isFinite(value) && value > 0 ? value : 0);
    principal = finite(principal);
    const payments = finite(years) * 12;
    const rate = finite(annualRate) / 1200;
    if (!payments || !principal) return 0;
    const payment = rate
      ? principal * (rate / -Math.expm1(-payments * Math.log1p(rate)))
      : principal / payments;
    return Number.isFinite(payment) ? payment : 0;
  }

  // The monthly parts, in whole currency units. The total is the sum of the rounded parts, so the figures
  // shown always add up to the total shown.
  function breakdown(input) {
    const clamp = (value, max) => (Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0);
    const price = clamp(input.price, 1e12);
    const downPercent = clamp(input.downPercent, 100);
    const loan = price * (1 - downPercent / 100);
    const included = input.includeTaxes !== false;
    const pmiApplies = downPercent < PMI_THRESHOLD_PERCENT;
    const raw = {
      pi: monthlyPayment(loan, clamp(input.rate, 100), clamp(input.years, 1e4)),
      tax: included ? (price * clamp(input.taxRate, 100)) / 1200 : 0,
      insurance: included ? clamp(input.insurance, 1e9) / 12 : 0,
      pmi: pmiApplies ? (loan * clamp(input.pmiRate, 100)) / 1200 : 0,
      hoa: clamp(input.hoa, 1e6),
    };
    const parts = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, Math.round(value)]));
    const total = Object.values(parts).reduce((sum, value) => sum + value, 0);
    return { price, downPercent, loan, included, pmiApplies, raw, parts, total };
  }

  // The fields each part's amount is computed from. A part is unknown while any of them is invalid.
  const NEEDS = {
    pi: ["price", "rate"],
    tax: ["price", "taxRate"],
    insurance: ["insurance"],
    pmi: ["price", "pmiRate"],
    hoa: ["hoa"],
  };
  const connected = new WeakMap();

  function connect(element, options = {}) {
    // Connecting again (a new language, new strings) replaces the first connection.
    connected.get(element)?.abort();
    const lifetime = new AbortController();
    connected.set(element, lifetime);
    const { signal } = lifetime;
    const { UniformFormat } = root;
    const locale = UniformFormat.locale(element, options.locale);
    const t = translate(element, locale, { ...root.UniformCalculatorStrings, ...options.strings });
    const c = (key, values) => t(`calculator.${key}`, values);
    const currency = element.dataset.uCurrency || "USD";
    const format = (value, extra) => UniformFormat.number(value, { locale, ...extra });
    const money = { format: (value) => UniformFormat.currency(value, { locale, currency, digits: 0 }) };
    const symbol =
      new Intl.NumberFormat(locale, { style: "currency", currency })
        .formatToParts(0)
        .find((part) => part.type === "currency")?.value ?? "";
    const percent = {
      format: (fraction) => UniformFormat.percent(fraction, { locale, maximumFractionDigits: 3 }),
    };
    const plain = { format: (value) => format(value, { useGrouping: "always", maximumFractionDigits: 20 }) };
    const whole = { format: (value) => format(value, { useGrouping: "always", maximumFractionDigits: 0 }) };
    const years = (count) => format(count, { style: "unit", unit: "year", unitDisplay: "long" });
    const rateText = (rate) => percent.format(rate / 100);

    const $ = (id) => element.querySelector(`#${id}`);
    const fields = [
      { id: "calc-price", key: "price", kind: "whole", max: 1e12, example: 450000 },
      { id: "calc-rate", key: "rate", kind: "rate", max: 100, example: 6.5 },
      { id: "calc-hoa-input", key: "hoa", kind: "whole", max: 1e6, example: 250 },
      { id: "calc-tax-rate", key: "taxRate", kind: "rate", max: 100, example: 1.2 },
      { id: "calc-insurance", key: "insurance", kind: "whole", max: 1e9, example: 1000 },
      { id: "calc-pmi-rate", key: "pmiRate", kind: "rate", max: 100, example: 0.5 },
    ].map((field) => ({ ...field, input: $(field.id), error: $(`${field.id}-error`) }));
    const downInput = $("calc-down");
    const termInput = $("calc-term");
    const includeTaxes = $("calc-taxes");
    const downLabel = $("calc-down-percent");
    const paymentOutput = $("calc-payment");
    const rows = Object.fromEntries(
      [...element.querySelectorAll("[data-u-part]")].map((row) => [row.dataset.uPart, row]),
    );

    const formatField = (field, value) => (field.kind === "rate" ? plain : whole).format(value);
    const exampleText = (field) => formatField(field, field.example);

    // Order: parse, validate, show. A failure leaves the typed text exactly as it is.
    function read(field) {
      const result = parseNumber(field.input.value, locale, field.kind, symbol);
      if (!result.ok) {
        return { ok: false, message: c(result.reason, { example: exampleText(field) }) };
      }
      if (field.key === "price" && result.value <= 0)
        return { ok: false, message: c("priceAbove", { amount: money.format(0) }) };
      if (result.value < 0 || result.value > field.max) {
        return {
          ok: false,
          message: c("range", { min: formatField(field, 0), max: formatField(field, field.max) }),
        };
      }
      const warn =
        field.key === "rate" && (result.value === 0 ? "zeroRate" : result.value > 20 && "highRate");
      return { ok: true, value: result.value, warning: warn ? c(warn) : "" };
    }

    function flag(field, result) {
      const text = result.ok ? result.warning : result.message;
      if (result.ok) field.input.removeAttribute("aria-invalid");
      else field.input.setAttribute("aria-invalid", "true");
      field.error.textContent = text;
      field.error.hidden = !text;
      // A warning is drawn in the warning role, not as an error; an error or an empty slot drops it.
      if (result.ok && result.warning) field.error.dataset.uState = "warning";
      else delete field.error.dataset.uState;
    }

    // An amount, or its empty state: a part that does not apply says so, one that cannot be worked out yet is
    // unknown (the word "Unknown", visible and muted), never a bare dash or a made-up $0.
    const mark = (target, shown) => {
      if (shown.kind === "value" || shown.kind === "zero") delete target.dataset.uState;
      else target.dataset.uState = shown.kind;
    };
    const putAmount = (target, amount) =>
      mark(target, UniformFormat.put(target, amount, { as: "currency", currency, digits: 0, locale }));
    let loanless;
    const show = (part, amount, assumption) => {
      const row = rows[part];
      if (!row) return;
      const cellAmount = row.querySelector('[data-u-cell="amount"]');
      if (part === "pi" && amount === 0 && loanless) {
        cellAmount.textContent = c("noLoan");
        delete cellAmount.dataset.uState;
      } else putAmount(cellAmount, amount);
      const cell = row.querySelector('[data-u-cell="assumption"]');
      if (assumption === null) mark(cell, UniformFormat.put(cell, null, { locale }));
      else {
        cell.textContent = assumption;
        delete cell.dataset.uState;
      }
    };
    const live = paymentOutput.closest("p") ?? paymentOutput.parentElement;
    if (!live.hasAttribute("aria-live")) live.setAttribute("aria-live", "polite");
    const blocked = live.appendChild(element.ownerDocument.createElement("span"));
    blocked.className = "u-hint";
    const NOT_APPLICABLE = { state: "not-applicable" };

    function calculate() {
      const values = {};
      let stuck = "";
      for (const field of fields) {
        const result = read(field);
        flag(field, result);
        if (result.ok) values[field.key] = result.value;
        else stuck ||= field.key;
      }
      const known = (part) => NEEDS[part].every((key) => values[key] !== undefined);
      const downPercent = Number(downInput.value);
      const percentText = percent.format(downPercent / 100);
      downLabel.textContent =
        values.price === undefined
          ? percentText
          : c("downPayment", {
              percent: percentText,
              amount: money.format(Math.round(values.price * (downPercent / 100))),
            });
      if (fields.every((field) => values[field.key] !== undefined)) delete element.dataset.uState;
      else element.dataset.uState = "incomplete";

      const termYears = Number(termInput.value);
      const result = breakdown({
        ...values,
        downPercent,
        years: termYears,
        includeTaxes: includeTaxes.checked,
      });
      const threshold = percent.format(PMI_THRESHOLD_PERCENT / 100);
      // Each part is: not applicable, unknown (a field it depends on is invalid), or its figure. Assumption text
      // is kept for every field that did parse.
      const amount = (part, applies = true) =>
        !applies ? NOT_APPLICABLE : known(part) ? result.parts[part] : null;
      const parts = {
        pi: amount("pi"),
        tax: amount("tax", result.included),
        insurance: amount("insurance", result.included),
        pmi: amount("pmi", result.pmiApplies),
        hoa: amount("hoa"),
      };
      loanless = result.loan <= 0;
      show(
        "pi",
        parts.pi,
        known("pi")
          ? c("loanTerms", {
              rate: rateText(values.rate),
              term: years(termYears),
              loan: money.format(Math.round(result.loan)),
            })
          : null,
      );
      show(
        "tax",
        parts.tax,
        !result.included
          ? c("notIncluded")
          : values.taxRate === undefined
            ? null
            : c("taxRate", { rate: rateText(values.taxRate) }),
      );
      show(
        "insurance",
        parts.insurance,
        !result.included
          ? c("notIncluded")
          : values.insurance === undefined
            ? null
            : c("insurance", { amount: money.format(values.insurance) }),
      );
      show(
        "pmi",
        parts.pmi,
        !result.pmiApplies
          ? c("pmiNotApplied", { threshold })
          : values.pmiRate === undefined
            ? null
            : c("pmiApplied", { rate: rateText(values.pmiRate), threshold }),
      );
      show(
        "hoa",
        parts.hoa,
        values.hoa === undefined ? null : c("hoa", { amount: money.format(values.hoa) }),
      );
      // The total adds the parts that apply; it is unknown while any of them is.
      const total = Object.values(parts).reduce(
        (sum, part) => (sum === null || part === null ? null : sum + (part === NOT_APPLICABLE ? 0 : part)),
        0,
      );
      putAmount(paymentOutput, total);
      blocked.textContent = stuck ? c("blocked", { field: c(`field.${stuck}`) }) : "";
      setState(rows.tax, !result.included);
      setState(rows.insurance, !result.included);
      setState(rows.pmi, !result.pmiApplies);
    }

    function setState(row, excluded) {
      if (!row) return;
      if (excluded) row.dataset.uState = "excluded";
      else delete row.dataset.uState;
    }

    // The static page carries English-format numbers; show them in the page locale.
    const prefix = element.querySelector("[data-u-currency-symbol]");
    if (prefix) prefix.textContent = symbol;
    const run = guard("calculator", calculate);
    for (const field of fields) {
      const initial = Number(field.input.dataset.uValue);
      if (field.input.dataset.uValue !== undefined && Number.isFinite(initial))
        field.input.value = formatField(field, initial);
      field.input.addEventListener("input", run, { signal });
      // Format only after a valid commit; invalid text stays as typed.
      field.input.addEventListener(
        "change",
        guard("calculator", () => {
          const result = read(field);
          if (result.ok) field.input.value = formatField(field, result.value);
        }),
        { signal },
      );
    }
    [downInput, termInput, includeTaxes].forEach((input) => input.addEventListener("input", run, { signal }));
    try {
      calculate();
    } catch (error) {
      lifetime.abort();
      throw error;
    }
    return () => lifetime.abort();
  }

  root.UniformCalculator = Object.freeze({
    connect,
    monthlyPayment,
    breakdown,
    parseNumber,
    defaultStrings,
    PMI_THRESHOLD_PERCENT,
  });
  const document = root.document;
  if (document) {
    const connectAll = () =>
      document.querySelectorAll("[data-u-calculator]").forEach(guard("calculator", (el) => connect(el)));
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", connectAll);
    else connectAll();
  }
})(globalThis);
