# Checkbox and radio (choice)

> Choose any or one of a few options with native checkboxes and radio buttons, each inside its label.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People pick any number of options from a short list, or exactly one from a few, and all options should stay in view.

## Use instead

- `segmented` when one choice switches the view or the sort of what is on screen.
- `select` when there are many options and showing them all would crowd the form.
- `switch` when one setting turns on or off right away.

## Where it lives

Filters such as property types or must-have features, and answers on an intake form such as how you want to be contacted.

## What it balances

- Showing every option helps people compare, but a long list takes over the page.
- A big tappable label is easier to hit than a small box.
- Several options are one question, so the group needs one name and one error.

## Used inside

`calculator`, `multi-step-intake`

## When not to use it

- For more than about seven options: use a select or a combobox.
- For an immediate on or off setting: use a switch.
- For a view or sort that changes the page at once: segmented reads better.

## States

- default
- checked
- indeterminate
- focus
- disabled
- invalid
- long labels

## Requirements

- Wrap each native input in a label (u-choice) so the words are part of the hit area.
- Group related choices in a fieldset (u-choice-group) with a legend.
- Put a group's error text in the fieldset and name it in the fieldset's aria-describedby while it shows.
- Use u-choice-group--plain when the fieldset sits inside an existing form or panel and does not need a second frame. Keep its native legend, label hit areas, hints and error messages.

## Customization

- u-choice-group--stack (one per line)
- u-choice__hint (a line under one choice)
- Density: data-u-density="compact"

## Dependencies

- design.css

## Limitations

- The box and circle are the browser's own, tinted with accent-color; their exact drawing differs by browser.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-choice-group`
- `u-choice`
- `u-choice-group--stack`
- `u-choice__hint`

## Example markup

Read `dist/catalog/choice.markup.html` from the same installed kit, or request `get_component` with `{ id: "choice", detail: "full" }`. Load the example only when implementing this entry.
