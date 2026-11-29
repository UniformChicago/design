# Combobox (combobox)

> Suggest areas and addresses as the user types, from the page's datalist or the application's asynchronous search, with focus kept in the input.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

People type to find an area or address and pick a suggestion, or keep what they typed.

## Use instead

- `search` when people look for results across the product, not fill in one value.
- `select` when the list is short and fixed, and people should only pick from it.
- `field` when people type free text and nothing needs suggesting.

## Where it lives

The location box on a search, an address on a form, a neighborhood filter.

## What it balances

- Suggestions save typing, yet people must still be able to enter what they mean.
- Keyboard and screen reader users need the same picking as a mouse.
- Asking a server on every key press is slow, so requests wait for a pause.

## Contains

`search`

## Used inside

`multi-step-intake`

## When not to use it

- For a short fixed list: use a select.
- For searching a whole site: use search.
- For a value that must come only from a list: check it on the server, because typed text is allowed.

## States

- closed
- suggestions
- active option
- loading
- no matches
- error
- offline

## Requirements

- Wrap a label and a u-search field in an element marked data-u-combobox. Give the input a datalist (list attribute) so it suggests and submits without script.
- The script takes over: role=combobox, aria-expanded, aria-controls and aria-activedescendant on the input, a listbox popup and a role=status line. Focus never leaves the input.
- Keys follow the APG combobox: Down and Up move through suggestions (Alt+Down opens without moving), Enter picks, Escape closes or else clears, Tab closes.
- For asynchronous suggestions listen to uniform:combobox-search and call detail.respond(promise) with a list of strings or { value, label, detail }; honor detail.signal. respond() delivers the results, not completion, which is why it is not the waitUntil(promise) hook of uniform:submit and uniform:review. A new input, Escape and dispose abort the request; a rejection shows combobox.error (combobox.offline when offline), an AbortError is silent, and a reply to an older query or one that arrives after cancel or dispose is dropped. Requests wait for a 250 ms pause; the loading line shows only after 400 ms; older replies are dropped.
- A pick dispatches uniform:combobox-select with { value, label } and fills a hidden input marked data-u-combobox-value.

## Customization

- Label and placeholder
- Suggestion source (datalist or uniform:combobox-search)
- Strings: combobox.*

## Dependencies

- design.css
- behaviors/core.js
- behaviors/popover.js
- behaviors/combobox.js
- UniformInteractions.mount(document)

## Limitations

- Shows at most ten datalist suggestions; an asynchronous source decides its own count.
- The popup is placed below the field and is not repositioned to stay in the viewport.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-combobox`
- `u-search`
- `u-icon`
- `u-icon--20`
- `u-search__icon`
- `u-search__input`
- `u-icon-button`
- `u-search__clear`
- `u-button`
- `u-hint`

## Example markup

Read `dist/catalog/combobox.markup.html` from the same installed kit, or request `get_component` with `{ id: "combobox", detail: "full" }`. Load the example only when implementing this entry.
