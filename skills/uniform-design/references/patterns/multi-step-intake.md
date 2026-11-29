# Multi-step intake (multi-step-intake)

> Ask a short series of questions, one step at a time, with a review and an in-page confirmation.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

A long form is split into a few steps, with a review and a confirmation at the end.

## Use instead

- `field` when the form fits one screen and needs no steps.
- `calculator` when the person wants an instant estimate, not to send answers.

## Where it lives

A buyer or seller inquiry on a broker site: what are you looking for, your budget and timing, and your contact details, then review and a reply time.

## What it balances

- Short steps feel easy on a phone, but people still want to go back and fix an answer.
- Progress should be said in words first, with the bar only as decoration.
- The form must still send without script, so steps cannot depend on JavaScript to work.

## Contains

`field`, `combobox`, `segmented`, `choice`, `button`, `facts`, `status`

## When not to use it

- For a form with five or fewer fields: one page is quicker.
- When the answers must be saved on the server as people type: the pattern keeps only a quiet local draft, so add that in your product.
- For sensitive data in a URL: always send with POST.

## Components

- `field`
- `choice`
- `combobox`
- `segmented`
- `button`
- `status`
- `facts`
- `panel`

## States

- initial
- invalid
- saved
- review
- sending
- confirmed
- step-progress

## Requirements

- Validate before advancing; retain values on Back; focus each new step heading; one inline error per field, and the summary only when two or more fields fail.
- Replace example copy and persistence with application-owned data and policy.
- Use data-u-stepper, data-u-step, data-u-next, data-u-back and data-u-step-count hooks. Listen to uniform:step-change to render a review and uniform:submit to send through application code.
- Mount one stepper per root; keep its data-u-step-list in that root. Application owns draft persistence and completion side effects.
- Without JavaScript the form shows every step on one page and submits normally with native validation; the stepper hides inactive steps, adds novalidate and sets data-u-ready only once mounted. Server-side validation is the documented no-JavaScript path: validate again on the server and re-render with errors.
- Never put hidden or novalidate in the markup. Controls and steps that need the script (Back, Save draft, the review step) carry data-u-needs-js (on any element: a button, a step, a route item), and buttons are also disabled: the stylesheet keeps them out of the page until the stepper has mounted, which then enables them. Put the final action label in the submit button markup so the page without scripts names what it does.
- Advancing a step is validated by the validation part, which checks only the shown step: a failed step shows the error summary, puts the Error: prefix on the page title and moves focus to the summary, exactly like a one-page form. Fields carry aria-invalid only while invalid and aria-describedby only while their error shows. The last step fires uniform:submit with detail.waitUntil(promise), which keeps the submit button busy until the promise settles (set data-u-busy on the button for the status text); a rejection fires uniform:submit-error. Without wait() the browser submits the form.
- Give the form method="post": lead data must never land in a URL or a log. Without JavaScript the same POST is the path.
- Progress is text first, "Step 1 of 3 · about a minute", with a segmented bar (u-intake__segments) as decoration; the review is a fourth view that the count does not include.
- Give each step its own history entry (#step-1, #step-2, #step-3, #review) so the phone Back button returns one step; an Edit link in the review is an ordinary link to a step's hash.
- Save the answers quietly as they change and show a Saved tag (u-intake__saved) once the last change is stored, with data-u-state="saved" on it; there is no Save draft button. Do not save consent.
- Show the confirmation in the page, in place of the form, with a ledger success tag, a reference number, the reply time and what happens next. Do not redirect.
- On a phone the action is a full-width bar that stays at the bottom of the screen (u-intake__actions). An intake is a focused flow: it draws no side navigation (u-app:has(.u-intake)).
- Step list progress: u-step-list marks the current step with aria-current="step" and finished steps with data-u-complete="true". Set --u-step-progress (0 to 1) on the current step to fill the connector under it from the top; the fill scales by transform and, without the property, the list looks as it always did. Set it from script with element.style.setProperty (allowed under a strict CSP) or from your own stylesheet. u-step-list--row shows the steps as small dots in a row: finished steps are filled dots, the current step a short bar that fills by --u-step-progress, the rest empty dots, all at 3:1 or more against the surface (--u-color-track, --u-color-link) in every brand, mode and contrast setting. The labels stay in the markup for assistive technology and are hidden from view at every width; the row works without JavaScript and mirrors in right-to-left. The fill is decoration: state the progress in text you write, such as "Step 2 of 4", beside the list.

## Customization

- Content
- Data bindings
- Composition using documented components
- --u-step-progress (0 to 1, on the current step)

## Dependencies

- design.css
- behaviors/core.js
- behaviors/validation.js
- behaviors/stepper.js
- format.js (fields marked data-u-number)
- UniformInteractions.mount(document)

## Limitations

- Example controllers are examples; application backend, authorization and regulatory rules are not supplied.
- Back, the progress cue, the Saved tag and the review are unavailable, and not shown, without JavaScript.

## Classes

- `u-page-header`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-intake`
- `u-intake__progress`
- `u-meta`
- `u-intake__count`
- `u-tag`
- `u-tag--ok`
- `u-intake__saved`
- `u-button`
- `u-button--quiet`
- `u-intake__segments`
- `u-hint`
- `u-intake__status`
- `u-section-heading`
- `u-intake__choices`
- `u-sr`
- `u-intake__choice`
- `u-intake__choice-title`
- `u-intake__choice-hint`
- `u-field__error`
- `u-combobox`
- `u-search`
- `u-search__input`
- `u-field`
- `u-segmented`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-choice`
- `u-intake__consent`
- `u-panel`
- `u-intake__summary`
- `u-intake__summary-row`
- `u-intake__summary-title`
- `u-intake__edit`
- `u-facts`
- `u-facts--stacked`
- `u-intake__actions`
- `u-intake__done`
- `u-intake__next`
- `u-actions`
- `u-intake__note`

## Example markup

Read `dist/catalog/multi-step-intake.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "multi-step-intake", detail: "full" }`. Load the example only when implementing this entry.
