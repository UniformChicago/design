// Payment calculator preview. Every figure is an example the adopter replaces; nothing here is a quote.
// Numbers, money and percentages come from the shared formatter (UniformFormat) in the page locale.
import "../dist/format.js";

// Every user-visible string this script writes. English defaults; an adopter overrides any of them with
// connectCalculator(root, { strings }), with window.UniformCalculatorStrings before this script runs, or
// for a whole language with UniformStrings.add(locale, { "calculator.invalid": "…" }).
export const defaultStrings = {
  unavailable: "—",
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
};

// Mortgage insurance is charged while the down payment is under this share of the price.
export const PMI_THRESHOLD_PERCENT = 20;

const EN = Object.fromEntries(
  Object.entries(defaultStrings).map(([key, text]) => [`calculator.${key}`, text]),
);
globalThis.UniformStrings?.define(EN);
// The catalog when strings.js is loaded; otherwise the built-in English. Overrides take the short names above
// or the full catalog keys.
const translate = (root, locale, overrides) => {
  const strings = Object.fromEntries(
    Object.entries(overrides).map(([key, text]) => [key.includes(".") ? key : `calculator.${key}`, text]),
  );
  if (globalThis.UniformStrings)
    return globalThis.UniformStrings.translator(root, { locale, strings, defaults: EN });
  return (key, values = {}) =>
    (strings[key] ?? EN[key]).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
};
const { parseNumber } = globalThis.UniformFormat;
export { parseNumber };

export function monthlyPayment(principal, annualRate, years) {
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
export function breakdown(input) {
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

export function connectCalculator(root, options = {}) {
  const locale = UniformFormat.locale(root, options.locale);
  const t = translate(root, locale, { ...globalThis.UniformCalculatorStrings, ...options.strings });
  const currency = root.dataset.uCurrency || "USD";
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

  const $ = (id) => root.querySelector(`#${id}`);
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
    [...root.querySelectorAll("[data-u-part]")].map((row) => [row.dataset.uPart, row]),
  );

  const formatField = (field, value) => (field.kind === "rate" ? plain : whole).format(value);
  const exampleText = (field) => formatField(field, field.example);

  // Order: parse, validate, show. A failure leaves the typed text exactly as it is.
  function read(field) {
    const result = parseNumber(field.input.value, locale, field.kind, symbol);
    if (!result.ok) {
      return { ok: false, message: t(`calculator.${result.reason}`, { example: exampleText(field) }) };
    }
    if (result.value < 0 || result.value > field.max) {
      return {
        ok: false,
        message: t("calculator.range", { min: formatField(field, 0), max: formatField(field, field.max) }),
      };
    }
    return { ok: true, value: result.value };
  }

  function flag(field, result) {
    if (result.ok) {
      field.input.removeAttribute("aria-invalid");
      field.error.hidden = true;
      field.error.textContent = "";
    } else {
      field.input.setAttribute("aria-invalid", "true");
      field.error.textContent = result.message;
      field.error.hidden = false;
    }
  }

  function show(part, amount, assumption) {
    const row = rows[part];
    if (!row) return;
    row.querySelector('[data-u-cell="amount"]').textContent = amount;
    row.querySelector('[data-u-cell="assumption"]').textContent = assumption;
  }

  function calculate() {
    const values = {};
    let valid = true;
    for (const field of fields) {
      const result = read(field);
      flag(field, result);
      if (result.ok) values[field.key] = result.value;
      else valid = false;
    }
    const downPercent = Number(downInput.value);
    const percentText = percent.format(downPercent / 100);
    downLabel.textContent =
      values.price === undefined
        ? percentText
        : t("calculator.downPayment", {
            percent: percentText,
            amount: money.format(Math.round(values.price * (downPercent / 100))),
          });

    if (!valid) {
      paymentOutput.textContent = t("calculator.unavailable");
      for (const part of Object.keys(rows))
        show(part, t("calculator.unavailable"), t("calculator.unavailable"));
      root.dataset.uState = "incomplete";
      return;
    }
    delete root.dataset.uState;

    const termYears = Number(termInput.value);
    const result = breakdown({
      ...values,
      downPercent,
      years: termYears,
      includeTaxes: includeTaxes.checked,
    });
    const threshold = percent.format(PMI_THRESHOLD_PERCENT / 100);
    paymentOutput.textContent = money.format(result.total);
    show(
      "pi",
      money.format(result.parts.pi),
      t("calculator.loanTerms", {
        rate: rateText(values.rate),
        term: years(termYears),
        loan: money.format(Math.round(result.loan)),
      }),
    );
    show(
      "tax",
      money.format(result.parts.tax),
      result.included
        ? t("calculator.taxRate", { rate: rateText(values.taxRate) })
        : t("calculator.notIncluded"),
    );
    show(
      "insurance",
      money.format(result.parts.insurance),
      result.included
        ? t("calculator.insurance", { amount: money.format(values.insurance) })
        : t("calculator.notIncluded"),
    );
    show(
      "pmi",
      money.format(result.parts.pmi),
      result.pmiApplies
        ? t("calculator.pmiApplied", { rate: rateText(values.pmiRate), threshold })
        : t("calculator.pmiNotApplied", { threshold }),
    );
    show("hoa", money.format(result.parts.hoa), t("calculator.hoa", { amount: money.format(values.hoa) }));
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
  const prefix = root.querySelector("[data-u-currency-symbol]");
  if (prefix) prefix.textContent = symbol;
  for (const field of fields) {
    const initial = Number(field.input.dataset.uValue);
    if (field.input.dataset.uValue !== undefined && Number.isFinite(initial))
      field.input.value = formatField(field, initial);
    field.input.addEventListener("input", calculate);
    // Format only after a valid commit; invalid text stays as typed.
    field.input.addEventListener("change", () => {
      const result = read(field);
      if (result.ok) field.input.value = formatField(field, result.value);
    });
  }
  [downInput, termInput, includeTaxes].forEach((input) => input.addEventListener("input", calculate));
  calculate();
}

if (typeof document !== "undefined")
  document.querySelectorAll("[data-calculator]").forEach((root) => connectCalculator(root));
