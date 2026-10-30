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

## Markup

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · state fixtures</span>
    <h1 class="u-page-title">Small details, complete states<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Reference implementations for forms, feedback, collections and review.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel">
    <h2 class="u-section-heading">Actions</h2>
    <div class="u-actions">
      <button type="button" class="u-button">Primary action</button
      ><button type="button" class="u-button u-button--quiet">Secondary action</button
      ><button type="button" class="u-button u-button--danger" data-u-dialog-open="confirm-example">
        Remove sample</button
      ><button type="button" class="u-button" disabled>Unavailable</button
      ><button
        type="button"
        class="u-button"
        aria-disabled="true"
        aria-busy="true"
        aria-describedby="saving-status"
      >
        Saving…
      </button>
    </div>
    <p class="u-hint" id="saving-status" role="status">
      Saving your changes. The busy button keeps focus and ignores repeat presses until the save finishes.
    </p>
    <p class="u-hint">Disabled controls need a nearby explanation.</p>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Fields &amp; selection</h2>
    <div class="u-form-grid">
      <div class="u-field">
        <label for="state-name">Record title</label
        ><input id="state-name" placeholder="Enter a title" aria-describedby="state-help" /><span
          id="state-help"
          class="u-hint"
          >Use a short, descriptive title.</span
        >
      </div>
      <div class="u-field">
        <label for="state-invalid">Required category</label
        ><input id="state-invalid" required aria-invalid="true" aria-describedby="state-error" /><span
          class="u-field__error"
          id="state-error"
          >Choose a category before continuing.</span
        >
      </div>
      <div class="u-field">
        <label for="state-readonly">Reference (read only)</label
        ><input id="state-readonly" value="Sample reference" readonly />
      </div>
      <div class="u-field">
        <label for="state-disabled">Assignment (unavailable)</label
        ><input
          id="state-disabled"
          disabled
          value="Not available in this example"
          aria-describedby="state-disabled-help"
        /><span id="state-disabled-help" class="u-hint">Choose a firm before assigning this record.</span>
      </div>
      <div class="u-field">
        <label for="state-select">Record status</label
        ><span class="u-select"
          ><select id="state-select">
            <option>Draft</option>
            <option>In review</option>
            <option>Complete</option>
          </select></span
        >
      </div>
      <div class="u-field">
        <label for="state-date">Personal check-in</label
        ><input id="state-date" type="date" aria-describedby="date-help" /><span id="date-help" class="u-hint"
          >A personal reminder, not an official deadline.</span
        >
      </div>
    </div>
    <fieldset class="u-choice-group">
      <legend>Preferred view</legend>
      <label><input type="radio" name="view" checked /> Comfortable</label
      ><label><input type="radio" name="view" /> Compact</label>
    </fieldset>
    <label class="u-choice"><input type="checkbox" /> Include archived records</label>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Local document selection</h2>
    <div class="u-field">
      <label for="sample-file">Choose a sample PDF</label
      ><input
        id="sample-file"
        type="file"
        accept="application/pdf,.pdf"
        data-u-file
        aria-describedby="file-help file-status"
      /><span class="u-hint" id="file-help"
        >PDF only, up to 5 MiB. This example inspects metadata locally; it never uploads the file.</span
      ><span id="file-status" class="u-hint" role="status">No file selected.</span>
    </div>
  </section>
  <div class="u-columns">
    <section class="u-panel">
      <h2 class="u-section-heading">Collection states</h2>
      <div class="u-empty">
        <h3 class="u-section-heading">Nothing here yet</h3>
        <p>Add the first record when you are ready.</p>
      </div>
      <p class="u-hint" role="status" aria-busy="true">Loading records…</p>
      <div class="u-callout u-callout--danger">
        <strong>Records could not be loaded</strong>
        <p>Your existing records have not changed. Retry when your connection returns.</p>
      </div>
    </section>
    <section class="u-panel">
      <h2 class="u-section-heading">Status &amp; provenance</h2>
      <div class="u-actions">
        <span class="u-tag u-tag--neutral">Draft</span><span class="u-tag u-tag--warn">Needs review</span
        ><span class="u-tag u-tag--ok">Complete</span>
      </div>
      <dl class="u-facts u-facts--stacked">
        <dt>Source</dt>
        <dd>User-provided sample</dd>
        <dt>Verification</dt>
        <dd>Not independently verified</dd>
        <dt>Last checked</dt>
        <dd>Not checked</dd>
      </dl>
      <p class="u-hint">Use text labels as well as color. Unknown values are not zero.</p>
    </section>
  </div>
  <section class="u-panel">
    <h2 class="u-section-heading">Review summary</h2>
    <dl class="u-facts">
      <dt>Record</dt>
      <dd>Sample document</dd>
      <dt>Requested change</dt>
      <dd>Confirm its category</dd>
      <dt>Outcome</dt>
      <dd>Pending review</dd>
    </dl>
    <p class="u-hint" id="dialog-result" role="status">No action taken.</p>
  </section>
</div>
<dialog
  class="u-dialog"
  id="confirm-example"
  aria-labelledby="dialog-heading"
  aria-describedby="dialog-description"
>
  <h2 class="u-section-heading" id="dialog-heading">Remove this sample?</h2>
  <p id="dialog-description">This is a local confirmation example. No record will be deleted.</p>
  <div class="u-actions">
    <button class="u-button u-button--quiet" type="button" data-u-dialog-close autofocus>Keep sample</button
    ><button class="u-button u-button--danger" type="button" data-u-dialog-close="confirmed">
      Confirm example
    </button>
  </div>
</dialog>
```
