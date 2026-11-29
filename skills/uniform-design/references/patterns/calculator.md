# Payment calculator (calculator)

> Estimate a monthly payment from price, down payment, rate and term, with a table of every part and the assumption behind it.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

People estimate a monthly payment and need to see each part and the assumption behind it.

## Use instead

- `field` when you only collect a number and do not compute anything.
- `table` when you list fixed figures that never change with inputs.

## Where it lives

A listing page or buyer tools page: a buyer tries a price, a down payment and a rate, and sees principal and interest, tax, insurance and the total.

## What it balances

- A buyer wants one number fast, yet every part of it must be visible so it is not a promise.
- Example rates and taxes are only estimates, so the page must say so beside the result.
- A wrong entry should not blank the whole result, only the parts that depend on it.

## Contains

`field`, `select`, `choice`, `slider`, `table`, `status`, `panel`

## When not to use it

- To quote a loan or approve a buyer: it is an estimate with example values.
- When rates and taxes are not yours to supply: replace the fixtures with your own source first.
- To collect an application: use the multi-step intake.

## Components

- `field`
- `select`
- `panel`
- `slider`
- `table`

## States

- default
- adjusted
- invalid
- incomplete

## Requirements

- Label every assumption as an input and show its value next to the result.
- Use application-owned rates; the fixture values are examples the adopter replaces.
- Numeric fields are text inputs with inputmode; they are parsed with the page locale and never reformatted while invalid.
- Show an error beside its field with aria-invalid and a described-by message, never as a live region.
- A part that does not apply (property tax and insurance switched off, no mortgage insurance at 20% down or more) reads Not applicable, with the reason in the assumption column; it is never shown as $0.
- An invalid field leaves the parts that do not depend on it as they are. The parts that do, and the total, read Unknown (a dash with the word for assistive technology) until the field is fixed; the assumption of every field that parsed stays.
- Load format.js, then calculator.js. Elements with data-u-calculator connect themselves; UniformCalculator.connect(root, { locale, strings }) connects one by hand. Override script text with window.UniformCalculatorStrings or the strings option.
- Compose inputs with u-field__control/u-field__affix, label accessories with u-field__header, and numeric table cells with u-table__num. Earlier u-calculator__input, __prefix, __control, __label-row and __amount classes remain compatible for existing copied markup.

## Customization

- Inputs
- Assumptions
- Currency (data-u-currency)
- Strings

## Dependencies

- design.css
- widgets.css
- format.js
- calculator.js
- strings.js (only to add languages)

## Limitations

- Fixture values for tax, insurance and mortgage insurance are examples, not quotes.
- Mortgage insurance applies below a 20% down payment; real programs differ.

## Classes

- `u-page-header`
- `u-tag`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-columns`
- `u-stack`
- `u-panel`
- `u-panel--accent`
- `u-section-heading`
- `u-hint`
- `u-field`
- `u-field__control`
- `u-field__affix`
- `u-field__error`
- `u-field__header`
- `u-calculator__percent`
- `u-slider`
- `u-form-grid`
- `u-select`
- `u-choice`
- `u-calculator__choice`
- `u-calculator__total`
- `u-calculator__breakdown`
- `u-table`
- `u-table--stack`
- `u-table__num`

## Example markup

Read `dist/catalog/calculator.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "calculator", detail: "full" }`. Load the example only when implementing this entry.
