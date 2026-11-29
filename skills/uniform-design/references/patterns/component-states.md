# Component state fixtures (component-states)

> State examples are fixtures; only labeled interactions perform local actions.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You check or design how a screen looks when it is empty, loading, failed or done.

## Use instead

- `empty` when you only need the empty-list block.
- `skeleton` when you only need a placeholder shape while content loads.
- `feedback` when you need to show one message after an action.

## Where it lives

Any screen in the agent portal or a buyer flow: a saved-homes list with nothing saved, a showing request that is sending, a failed upload and a confirmed booking.

## What it balances

- Every list and form will sometimes be empty or broken, and a blank screen reads as a bug.
- A busy button must stay reachable by keyboard while it waits.
- These pages are examples: real copy, saving and rules belong to the product.

## Contains

`empty`, `skeleton`, `feedback`, `button`, `field`, `dialog`, `status`

## When not to use it

- As a source of real behavior: the examples run locally and send nothing.
- For one-off messages: use feedback or a toast.
- To hide a slow screen: show progress or a skeleton, not a state gallery.

## Components

- `button`
- `field`
- `select`
- `dialog`
- `file`
- `feedback`

## States

- invalid
- disabled
- readonly
- busy
- empty
- error
- confirmation

## Requirements

- State examples are fixtures; only labeled interactions perform local actions.
- Replace fixture copy and persistence with application-owned data and policy.
- The busy button uses aria-busy and aria-disabled so it keeps focus; a nearby status explains the wait.

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css

## Limitations

- Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

## Classes

- `u-page-header`
- `u-tag`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-stack`
- `u-panel`
- `u-section-heading`
- `u-actions`
- `u-button`
- `u-button--quiet`
- `u-button--danger`
- `u-hint`
- `u-form-grid`
- `u-field`
- `u-field__error`
- `u-select`
- `u-choice-group`
- `u-choice`
- `u-columns`
- `u-empty`
- `u-callout`
- `u-callout--danger`
- `u-tag--neutral`
- `u-tag--warn`
- `u-tag--ok`
- `u-facts`
- `u-facts--stacked`
- `u-dialog`

## Example markup

Read `dist/catalog/component-states.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "component-states", detail: "full" }`. Load the example only when implementing this entry.
