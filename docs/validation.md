# Validation contract

Form validation is one part of the kit (`behaviors/validation.js`, or `interactions.js`). A one-page form marked
`data-u-validate` and a multi-step form (`data-u-stepper`) share it, so both show the same error summary, page
title prefix and focus move. For the markup and the field rules, see [controls](controls.md#validation).

## Events

| Event                  | Fired on | `detail`                                                |
| ---------------------- | -------- | ------------------------------------------------------- |
| `uniform:submit`       | the form | `{ key, wait(promise) }`                                |
| `uniform:submit-error` | the form | `{ error }`, when the promise given to `wait()` rejects |

`uniform:submit` fires only for a valid form (the last step of a multi-step form). `key` is the idempotency
key from a hidden `data-u-attempt-key` input. `wait(promise)` stops the browser's own submission and keeps the
submit button busy (`aria-busy`, `aria-disabled`, focus kept) until the promise settles; repeat submits are
ignored meanwhile. A rejection shows the `validation.failed` string and fires `uniform:submit-error`.
`uniform:complete` and `uniform:complete-error` were the pre-1.0 names of these two events.

## Validating one step at a time

The stepper part calls these two functions, and a custom wizard can too. Both are on `UniformInteractions` and
need the validation part to be loaded and mounted on the form (a form with `data-u-stepper` is mounted by it,
with or without `data-u-validate`).

### `UniformInteractions.validateStep(form, event)`

Checks the fields of the step that is shown (the `[data-u-step]` without `hidden`) and returns one of:

| Return      | Meaning                                                                                                                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"invalid"` | A field failed, or the form is busy. The summary is shown and focused, the title is prefixed, `event.preventDefault()` was called.                                                            |
| `"next"`    | The step is valid and another step follows. `event.preventDefault()` was called; show the next step.                                                                                          |
| `"sent"`    | The step is valid and last. `uniform:submit` was dispatched and the submit button is busy. If a listener called `wait()`, `event.preventDefault()` was called; otherwise the browser submits. |
| `undefined` | `form` is not a mounted `data-u-stepper` form, so nothing was checked.                                                                                                                        |

`event` is the form's `submit` event; its `submitter` becomes the busy button. A check that throws still calls
`event.preventDefault()`, so unchecked data is never submitted.

### `UniformInteractions.resetStep(form)`

Call it when the visible step changes. It clears the errors of the step you left, hides the summary, removes
the title prefix and removes `aria-invalid` and `aria-describedby` from the fields. It returns nothing (and
does nothing on a form that is not mounted).

```js
form.addEventListener("submit", (event) => {
  const result = UniformInteractions.validateStep(form, event);
  if (result === "next") {
    showNextStep();
    UniformInteractions.resetStep(form);
  }
});
```

## Strings

`validation.summary`, `validation.title`, `validation.prefix`, `validation.number`, `validation.ambiguous`,
`validation.busy` and `validation.failed`. Override any of them as described in [languages](i18n.md).
