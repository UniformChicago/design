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

## Markup

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Pattern · components</span>
    <h1 class="u-page-title">Financial calculator<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Interactive estimation for monthly costs, with every assumption shown.</p>
  </div>
</div>
<section data-u-calculator data-u-currency="USD" aria-label="Sample calculator">
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel u-panel--accent">
        <h2 class="u-section-heading">Estimate your payments</h2>
        <p class="u-hint">
          Adjust the variables to explore an illustrative monthly payment. Estimate only, not an offer of
          credit.
        </p>

        <div class="u-field">
          <label for="calc-price">Home price</label>
          <div class="u-field__control">
            <span class="u-field__affix" data-u-currency-symbol aria-hidden="true">$</span>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-price"
              value="450,000"
              data-u-value="450000"
              aria-describedby="calc-price-error"
            />
          </div>
          <span class="u-field__error" id="calc-price-error" hidden></span>
        </div>

        <div class="u-field">
          <div class="u-field__header">
            <label for="calc-down">Down payment</label>
            <span class="u-hint u-calculator__percent" id="calc-down-percent">20% ($90,000)</span>
          </div>
          <input type="range" class="u-slider" id="calc-down" min="0" max="100" value="20" step="1" />
        </div>

        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-term">Loan program</label>
            <span class="u-select">
              <select id="calc-term">
                <option value="30">30-year fixed</option>
                <option value="15">15-year fixed</option>
                <option value="5">5 years</option>
              </select>
            </span>
          </div>
          <div class="u-field">
            <label for="calc-rate">Interest rate (% per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-rate"
              value="6.5"
              data-u-value="6.5"
              aria-describedby="calc-rate-error"
            />
            <span class="u-field__error" id="calc-rate-error" hidden></span>
          </div>
        </div>

        <div class="u-field">
          <label for="calc-hoa-input">Monthly HOA fees</label>
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            id="calc-hoa-input"
            value="250"
            data-u-value="250"
            aria-describedby="calc-hoa-input-error"
          />
          <span class="u-field__error" id="calc-hoa-input-error" hidden></span>
        </div>
      </section>

      <section class="u-panel">
        <h3 class="u-section-heading">Assumptions</h3>
        <p class="u-hint">
          These are example values for demonstration, not quotes. Replace them with figures from your own
          sources.
        </p>
        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-tax-rate">Property tax rate (% of price per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-tax-rate"
              value="1.2"
              data-u-value="1.2"
              aria-describedby="calc-tax-rate-error"
            />
            <span class="u-field__error" id="calc-tax-rate-error" hidden></span>
          </div>
          <div class="u-field">
            <label for="calc-insurance">Home insurance per year</label>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-insurance"
              value="1,000"
              data-u-value="1000"
              aria-describedby="calc-insurance-error"
            />
            <span class="u-field__error" id="calc-insurance-error" hidden></span>
          </div>
        </div>
        <div class="u-field">
          <label for="calc-pmi-rate">Mortgage insurance rate (% of loan per year)</label>
          <input
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            id="calc-pmi-rate"
            value="0.5"
            data-u-value="0.5"
            aria-describedby="calc-pmi-rate-hint calc-pmi-rate-error"
          />
          <span class="u-hint" id="calc-pmi-rate-hint">Applied only when the down payment is under 20%.</span>
          <span class="u-field__error" id="calc-pmi-rate-error" hidden></span>
        </div>
        <label class="u-choice u-calculator__choice">
          <input type="checkbox" id="calc-taxes" checked />
          Include property tax and home insurance
        </label>
      </section>
    </div>

    <div class="u-stack">
      <section class="u-panel">
        <h3 class="u-section-heading">Payment breakdown</h3>
        <p class="u-hint">
          Estimated monthly total: <strong id="calc-payment" class="u-calculator__total">$3,058</strong>
        </p>

        <div class="u-calculator__breakdown">
          <div
            class="u-table u-table--stack"
            tabindex="0"
            role="region"
            aria-label="Monthly payment breakdown"
          >
            <table role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Part</th>
                  <th role="columnheader" scope="col" class="u-table__num">Per month</th>
                  <th role="columnheader" scope="col">Assumption (example values)</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                <tr role="row" data-u-part="pi">
                  <th role="rowheader" scope="row">Principal &amp; interest</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-principal"
                  >
                    $2,275
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    6.5% over 30 years, $360,000 borrowed
                  </td>
                </tr>
                <tr role="row" data-u-part="tax">
                  <th role="rowheader" scope="row">Property tax</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-taxes-val"
                  >
                    $450
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    1.2% of the home price per year
                  </td>
                </tr>
                <tr role="row" data-u-part="insurance">
                  <th role="rowheader" scope="row">Home insurance</th>
                  <td role="cell" data-u-label="Per month" class="u-table__num" data-u-cell="amount">$83</td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">$1,000 per year</td>
                </tr>
                <tr role="row" data-u-part="pmi" data-u-state="excluded">
                  <th role="rowheader" scope="row">Mortgage insurance</th>
                  <td role="cell" data-u-label="Per month" class="u-table__num" data-u-cell="amount">
                    Not applicable
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    Not applied, because the down payment is 20% or more
                  </td>
                </tr>
                <tr role="row" data-u-part="hoa">
                  <th role="rowheader" scope="row">HOA fees</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-hoa"
                  >
                    $250
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    $250 per month, as entered
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</section>
```
