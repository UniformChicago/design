// Payment calculator preview. Every figure is an example the adopter replaces; nothing here is a quote.

// Every user-visible string this script writes. English defaults; an adopter overrides any of them with
// connectCalculator(root, { strings }) or, before this script runs, window.UniformCalculatorStrings.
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

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "");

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

function numberSymbols(locale) {
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const find = (type) => parts.find((part) => part.type === type)?.value;
  const digits = Array.from({ length: 10 }, (_, digit) => new Intl.NumberFormat(locale).format(digit));
  return {
    group: find("group") ?? "",
    decimal: find("decimal") ?? ".",
    minus: find("minusSign") ?? "-",
    digits,
  };
}

const SPACES = /[\s  ]/g;

// Parse typed text in the given locale. Never guesses: text that cannot be read, or that could mean two
// different numbers, comes back as a failure with a reason ("empty", "invalid" or "ambiguous").
//   kind "whole": whole units with optional grouping ("450,000")
//   kind "rate":  a plain decimal with no grouping ("6.5")
export function parseNumber(text, locale, kind = "whole", currencySymbol = "") {
  const fail = (reason) => ({ ok: false, reason });
  const symbols = numberSymbols(locale);
  let value = String(text).trim();
  if (currencySymbol) value = value.split(currencySymbol).join("").trim();
  if (!value) return fail("empty");
  const ascii = [...value].map((char) => {
    const digit = symbols.digits.indexOf(char);
    return digit >= 0 ? String(digit) : char;
  });
  let negative = false;
  if (ascii[0] === "-" || ascii[0] === symbols.minus) {
    negative = true;
    ascii.shift();
  }
  let body = ascii.join("");
  const groupIsSpace = symbols.group !== "" && !symbols.group.replace(SPACES, "");
  if (groupIsSpace) body = body.replace(SPACES, symbols.group);
  const decimal = symbols.decimal;
  const group = symbols.group;
  const allowed = new Set([..."0123456789", decimal, ...(group ? [group] : [])]);
  if (!body || [...body].some((char) => !allowed.has(char))) return fail("invalid");
  const decimals = body.split(decimal).length - 1;
  if (decimals > 1) return fail("invalid");
  const groups = group ? body.split(group).length - 1 : 0;
  const finish = (digits) => ({ ok: true, value: (negative ? -1 : 1) * Number(digits) });

  if (kind === "rate") {
    if (groups) {
      // "6,5" in a locale that groups with commas: a decimal comma or a typo, so ask.
      return decimals || !/^\d+\D\d+$/.test(body) ? fail("invalid") : fail("ambiguous");
    }
    if (!/\d/.test(body)) return fail("invalid");
    return finish(body.replace(decimal, "."));
  }

  if (decimals) {
    // "450.000" could be a foreign thousands separator; anything else is plainly not a whole amount.
    return /^\d{1,3}(\D\d{3})+$/.test(body) && !groups ? fail("ambiguous") : fail("invalid");
  }
  const digits = group ? body.split(group).join("") : body;
  if (!/^\d+$/.test(digits)) return fail("invalid");
  if (groups) {
    // Grouping must be the locale's own ("450,000", never "450,00" or "4,50,000").
    const toAscii = (text) =>
      [...text].map((char) => (symbols.digits.includes(char) ? symbols.digits.indexOf(char) : char)).join("");
    const expected = toAscii(
      new Intl.NumberFormat(locale, { useGrouping: "always", maximumFractionDigits: 0 }).format(
        Number(digits),
      ),
    );
    const same = (text) => (groupIsSpace ? text.replace(SPACES, group) : text);
    if (same(body) !== same(expected)) return fail("invalid");
  }
  return finish(digits);
}

export function connectCalculator(root, options = {}) {
  const strings = { ...defaultStrings, ...globalThis.UniformCalculatorStrings, ...options.strings };
  const requested = options.locale || root.closest("[lang]")?.lang || "en";
  const locale = (() => {
    try {
      return Intl.NumberFormat.supportedLocalesOf(requested).length ? requested : "en";
    } catch {
      return "en";
    }
  })();
  const currency = root.dataset.uCurrency || "USD";
  const money = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const symbol = money.formatToParts(0).find((part) => part.type === "currency")?.value ?? "";
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 3 });
  const plain = new Intl.NumberFormat(locale, { useGrouping: "always", maximumFractionDigits: 20 });
  const whole = new Intl.NumberFormat(locale, { useGrouping: "always", maximumFractionDigits: 0 });
  const years = (count) =>
    new Intl.NumberFormat(locale, { style: "unit", unit: "year", unitDisplay: "long" }).format(count);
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
      const message = result.reason === "empty" ? strings.empty : strings[result.reason];
      return { ok: false, message: fill(message, { example: exampleText(field) }) };
    }
    if (result.value < 0 || result.value > field.max) {
      return {
        ok: false,
        message: fill(strings.range, { min: formatField(field, 0), max: formatField(field, field.max) }),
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
        : fill(strings.downPayment, {
            percent: percentText,
            amount: money.format(Math.round(values.price * (downPercent / 100))),
          });

    if (!valid) {
      paymentOutput.textContent = strings.unavailable;
      for (const part of Object.keys(rows)) show(part, strings.unavailable, strings.unavailable);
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
      fill(strings.loanTerms, {
        rate: rateText(values.rate),
        term: years(termYears),
        loan: money.format(Math.round(result.loan)),
      }),
    );
    show(
      "tax",
      money.format(result.parts.tax),
      result.included ? fill(strings.taxRate, { rate: rateText(values.taxRate) }) : strings.notIncluded,
    );
    show(
      "insurance",
      money.format(result.parts.insurance),
      result.included
        ? fill(strings.insurance, { amount: money.format(values.insurance) })
        : strings.notIncluded,
    );
    show(
      "pmi",
      money.format(result.parts.pmi),
      result.pmiApplies
        ? fill(strings.pmiApplied, { rate: rateText(values.pmiRate), threshold })
        : fill(strings.pmiNotApplied, { threshold }),
    );
    show("hoa", money.format(result.parts.hoa), fill(strings.hoa, { amount: money.format(values.hoa) }));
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
