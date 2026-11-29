import { readFileSync } from "node:fs";
// Authored component demonstrations for /docs/<id>/. Each component has a bounded stage,
// meaningful cases, a status caption and synchronized copyable HTML that exports only the active specimen.
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const DEMO_SPECS = {
  // --- B01: button, field, select ---
  button: {
    stage: "cluster",
    cases: () => [
      [
        "default",
        "Hierarchy",
        "Compare a primary action with its quiet alternative.",
        `<div class="u-cluster">
  <button class="u-button" type="button">Save changes</button>
  <button class="u-button u-button--quiet" type="button">Cancel</button>
</div>`,
      ],
      [
        "navigation",
        "Navigation link",
        "Use a link when the action opens another page.",
        `<div class="u-stack">
  <a class="u-button" href="#button-demo-destination">View listing</a>
  <p class="u-hint" id="button-demo-destination">Example destination. Use your listing URL in a real site.</p>
</div>`,
      ],
      [
        "icon-overlay",
        "Icon buttons",
        "Compare the standard and filled icon controls; toggle either.",
        `<div class="u-cluster">
  <button class="u-icon-button" type="button" aria-label="Save The Northfield Brick Bungalow" aria-pressed="false">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
  </button>
  <button class="u-icon-button u-icon-button--overlay" type="button" aria-label="Favorite The Northfield Brick Bungalow" aria-pressed="true">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-heart" /></svg>
  </button>
</div>`,
      ],
      [
        "busy",
        "Busy",
        "A static busy state that keeps keyboard focus.",
        `<div class="u-cluster">
  <button class="u-button" type="button" aria-busy="true" aria-disabled="true" aria-describedby="buttons-status">
    Saving…
  </button>
  <span class="u-hint" id="buttons-status" role="status">Saving your changes.</span>
</div>`,
      ],
      [
        "retry",
        "Failure & retry",
        "Simulated submit: the first attempt fails. Try again to complete the preview.",
        `<form data-u-validate action="#button-retry-form" id="button-retry-form">
  <input type="hidden" name="attempt" value="attempt-showing-01" data-u-attempt-key />
  <div class="u-form-footer">
    <span class="u-hint" id="button-retry-status" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Sending request…">Send showing request</button>
  </div>
</form>`,
      ],
      [
        "disabled",
        "Disabled",
        "An unavailable action explains what it is waiting for.",
        `<div class="u-cluster">
  <button class="u-button" type="button" disabled>Download report</button>
  <span class="u-hint">The report is still being prepared.</span>
</div>`,
      ],
      [
        "long-label",
        "Long label",
        "Inspect a long action label in a narrow container.",
        `<button class="u-button" type="button">Send the updated listing details to everyone on the team</button>`,
      ],
    ],
  },

  field: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Offer form",
        "Submit empty fields, then correct the linked errors. Submission is simulated here.",
        `<form data-u-validate action="#forms" id="forms">
  <input type="hidden" name="attempt" data-u-attempt-key />
  <div class="u-field">
    <label for="ex-deal">Property address</label>
    <input id="ex-deal" name="deal" type="text" required placeholder="e.g. 412 Cedar Lane" />
    <span class="u-field__error" id="ex-deal-error" hidden>Enter the property address.</span>
  </div>
  <div class="u-field">
    <label for="ex-price">Offer price</label>
    <input id="ex-price" name="price" type="text" inputmode="numeric" data-u-number="whole" required aria-describedby="ex-price-hint" />
    <span class="u-hint" id="ex-price-hint">Whole dollars, such as 645,000.</span>
    <span class="u-field__error" id="ex-price-error" hidden>Enter the offer price.</span>
  </div>
  <div class="u-field">
    <label for="ex-notes">Notes</label>
    <textarea id="ex-notes" name="notes" rows="3"></textarea>
  </div>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Sending your offer…">Send offer</button>
  </div>
</form>`,
      ],
      [
        "retry-recovery",
        "Failure & retry",
        "Simulated submission: the first attempt fails; retry keeps your entries.",
        `<form data-u-validate action="#field-retry-form" id="field-retry-form">
  <input type="hidden" name="attempt" value="attempt-offer-01" data-u-attempt-key />
  <div class="u-field">
    <label for="retry-deal">Transaction</label>
    <input id="retry-deal" name="deal" type="text" required value="412 Cedar Lane" />
    <span class="u-field__error" id="retry-deal-error" hidden>Enter the property address.</span>
  </div>
  <div class="u-field">
    <label for="retry-price">Offer price</label>
    <input
      id="retry-price"
      name="price"
      type="text"
      inputmode="numeric"
      data-u-number="whole"
      required
      value="645,000"
      aria-describedby="retry-price-hint"
    />
    <span class="u-hint" id="retry-price-hint">Whole dollars, such as 645,000.</span>
    <span class="u-field__error" id="retry-price-error" hidden>Enter the offer price.</span>
  </div>
  <div class="u-field">
    <label for="retry-notes">Notes</label>
    <textarea id="retry-notes" name="notes" rows="2">Inspection contingency limited to structural and mechanical items.</textarea>
  </div>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Sending your offer…">Send offer</button>
  </div>
</form>`,
      ],
      [
        "invalid",
        "Invalid field",
        "An error stays beside the field it describes.",
        `<div class="u-field">
  <label for="field-offer-price">Offer price</label>
  <input
    id="field-offer-price"
    name="price"
    type="text"
    inputmode="numeric"
    data-u-number="whole"
    aria-invalid="true"
    aria-describedby="field-offer-price-hint field-offer-price-error"
  />
  <span class="u-hint" id="field-offer-price-hint">Whole dollars, such as 645,000.</span>
  <span class="u-field__error" id="field-offer-price-error">Enter the offer price.</span>
</div>`,
      ],
      [
        "error-summary",
        "Error summary",
        "Follow the error link, then enter the missing address.",
        `<form data-u-validate action="#field-summary-form" id="field-summary-form">
  <div class="u-error-summary" aria-labelledby="field-summary-title" tabindex="-1" data-u-error-summary>
    <h2 class="u-error-summary__title" id="field-summary-title">There is a problem</h2>
    <ul class="u-error-summary__list">
      <li><a href="#field-summary-deal">Enter the property address.</a></li>
    </ul>
  </div>
  <div class="u-field">
    <label for="field-summary-deal">Transaction</label>
    <input
      id="field-summary-deal"
      name="deal"
      type="text"
      required
      aria-invalid="true"
      aria-describedby="field-summary-deal-error"
    />
    <span class="u-field__error" id="field-summary-deal-error">Enter the property address.</span>
  </div>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Saving transaction…">Save transaction</button>
  </div>
</form>`,
      ],
      [
        "affix-readonly",
        "Affix & read-only",
        "The currency affix stays outside the input; the reference is read-only.",
        `<div class="u-stack">
  <div class="u-field">
    <div class="u-field__header">
      <label for="field-earnest">Earnest money deposit in US dollars</label>
      <span class="u-hint">Optional</span>
    </div>
    <div class="u-field__control">
      <span class="u-field__affix" aria-hidden="true">$</span>
      <input id="field-earnest" name="earnest" type="text" inputmode="numeric" data-u-number="whole" value="25,000" />
    </div>
  </div>
  <div class="u-field">
    <label for="field-pin">Listing reference</label>
    <input id="field-pin" name="pin" type="text" value="LISTING-EXAMPLE" readonly />
  </div>
</div>`,
      ],
      [
        "disabled",
        "Disabled",
        "A disabled field explains the missing assignment.",
        `<div class="u-field">
  <label for="field-escrow-agent">Assigned reviewer</label>
  <input id="field-escrow-agent" name="escrow" type="text" value="Not assigned" disabled />
  <span class="u-hint">A team owner can assign a reviewer.</span>
</div>`,
      ],
      [
        "long-label",
        "Long label",
        "Inspect a long field label in a narrow container.",
        `<div class="u-field">
  <label for="field-long-title">Name of the team member responsible for preparing the listing details</label>
  <input id="field-long-title" name="title-company" type="text" value="Example team" />
</div>`,
      ],
    ],
  },

  select: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Default",
        "Choose a listing status with the native control.",
        `<div class="u-field">
  <label for="example-status">Listing status</label>
  <span class="u-select">
    <select id="example-status" name="status">
      <option>Coming soon</option>
      <option selected>Active</option>
      <option>Under contract</option>
      <option>Closed</option>
    </select>
  </span>
</div>`,
      ],
      [
        "required",
        "Required",
        "Submit without a property type, then choose one and retry.",
        `<form data-u-validate action="#select-required-form" id="select-required-form">
  <input type="hidden" name="attempt" value="attempt-packet-01" data-u-attempt-key />
  <div class="u-field">
    <label for="select-property-type">Property type</label>
    <span class="u-select">
      <select id="select-property-type" name="property-type" required aria-describedby="select-type-hint">
        <option value="">Choose a property type</option>
        <option value="single-family">Single-family residence</option>
        <option value="townhouse">Rowhouse or townhouse</option>
        <option value="two-flat">Two-to-four unit building</option>
      </select>
    </span>
    <span class="u-hint" id="select-type-hint">Choose which property details to include in the packet.</span>
    <span class="u-field__error" id="select-property-type-error" hidden>Select a property type to generate the packet.</span>
  </div>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Generating packet…">Generate packet</button>
  </div>
</form>`,
      ],
      [
        "invalid",
        "Invalid",
        "Choose a financing option to clear the error.",
        `<form data-u-validate action="#select-invalid-form" id="select-invalid-form">
  <div class="u-error-summary" aria-labelledby="select-summary-title" tabindex="-1" data-u-error-summary>
    <h2 class="u-error-summary__title" id="select-summary-title">There is a problem</h2>
    <ul class="u-error-summary__list">
      <li><a href="#select-financing">Select the financing terms for this offer.</a></li>
    </ul>
  </div>
  <div class="u-field">
    <label for="select-financing">Financing terms</label>
    <span class="u-select">
      <select id="select-financing" name="financing" required aria-invalid="true" aria-describedby="select-financing-error">
        <option value="" selected>Choose financing terms</option>
        <option value="conventional">Conventional mortgage</option>
        <option value="cash">All cash</option>
        <option value="fha">FHA or VA loan</option>
      </select>
    </span>
    <span class="u-field__error" id="select-financing-error">Select the financing terms for this offer.</span>
  </div>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Saving terms…">Save terms</button>
  </div>
</form>`,
      ],
      [
        "disabled",
        "Disabled",
        "A disabled select explains the missing prerequisite.",
        `<div class="u-field">
  <label for="example-county">County</label>
  <span class="u-select">
    <select id="example-county" name="county" disabled>
      <option>Choose a state first</option>
    </select>
  </span>
  <span class="u-hint">Select the property state to load recording counties.</span>
</div>`,
      ],
      [
        "long-option",
        "Long option",
        "Try the long option at a narrow width.",
        `<div class="u-field">
  <label for="select-long-status">Contingency status</label>
  <span class="u-select">
    <select id="select-long-status" name="contingency">
      <option selected>Withdrawn after the inspection period and returned to the seller</option>
      <option>Attorney review extended by mutual agreement</option>
      <option>Clear to close</option>
    </select>
  </span>
</div>`,
      ],
    ],
  },

  // --- B02: choice, switch, segmented ---
  choice: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Checkboxes",
        "Choose one or more property types; the unavailable option stays in the group.",
        `<fieldset class="u-choice-group">
  <legend>Property type</legend>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="house" checked /> House</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="condo" /> Condo</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="townhouse" /> Townhouse</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="land" disabled /> Land</label>
  <span class="u-hint">Land listings are not included in this collection.</span>
</fieldset>`,
      ],
      [
        "radio-stack",
        "Radio stack",
        "Choose one financing option. Arrow keys move within the group.",
        `<fieldset class="u-choice-group u-choice-group--stack">
  <legend>Financing</legend>
  <label class="u-choice"><input type="radio" name="choice-financing" value="mortgage" checked /> Mortgage</label>
  <span class="u-choice__hint">Pre-approval letter attached.</span>
  <label class="u-choice"><input type="radio" name="choice-financing" value="cash" /> Cash</label>
  <label class="u-choice"><input type="radio" name="choice-financing" value="other" /> Seller financing</label>
</fieldset>`,
      ],
      [
        "invalid",
        "Invalid group",
        "Static error example: no occupancy option has been selected.",
        `<fieldset class="u-choice-group u-choice-group--stack" aria-describedby="choice-occupancy-error">
  <legend>Occupancy at closing</legend>
  <label class="u-choice"><input type="radio" name="choice-occupancy" value="owner" required aria-invalid="true" /> Primary residence</label>
  <label class="u-choice"><input type="radio" name="choice-occupancy" value="tenant" required aria-invalid="true" /> Tenant-occupied</label>
  <label class="u-choice"><input type="radio" name="choice-occupancy" value="vacant" required aria-invalid="true" /> Delivered vacant</label>
  <span class="u-field__error" id="choice-occupancy-error">Select how the property will be occupied at closing.</span>
</fieldset>`,
      ],
      [
        "long-label",
        "Long label",
        "Inspect wrapping when option labels span several lines.",
        `<fieldset class="u-choice-group u-choice-group--stack">
  <legend>Listing updates</legend>
  <label class="u-choice"><input type="checkbox" name="choice-contingency" value="attorney" checked /> Include newly listed homes with a private outdoor space and room for a home office</label>
  <label class="u-choice"><input type="checkbox" name="choice-contingency" value="appraisal" /> Include price changes for homes already on my shortlist</label>
</fieldset>`,
      ],
    ],
  },

  switch: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Notification settings",
        "Toggle a notification preference. Changes stay in this preview.",
        `<label class="u-switch">
  <input class="u-switch__input" type="checkbox" role="switch" name="alerts" checked />
  <span class="u-switch__track" aria-hidden="true"></span>
  Email me new listings
</label>`,
      ],
      [
        "disabled",
        "Disabled",
        "An unavailable preference explains the prerequisite.",
        `<div class="u-stack">
  <label class="u-switch">
    <input class="u-switch__input" type="checkbox" role="switch" name="calls" disabled />
    <span class="u-switch__track" aria-hidden="true"></span>
    Phone reminders
  </label>
  <p class="u-hint">Add a phone number before enabling reminders.</p>
</div>`,
      ],
      [
        "long-label",
        "Long label",
        "The label wraps beside the switch without shrinking its target.",
        `<label class="u-switch">
  <input class="u-switch__input" type="checkbox" role="switch" name="attorney-digest" checked />
  <span class="u-switch__track" aria-hidden="true"></span>
  Notify everyone on the team when new photos or an updated floor plan are added to a saved listing
</label>`,
      ],
    ],
  },

  segmented: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Inline",
        "Choose a view with the pointer or arrow keys. This example changes the selection only.",
        `<fieldset class="u-segmented">
  <legend>View</legend>
  <div class="u-segmented__track">
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-view" value="list" checked /><span class="u-segmented__label">List</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-view" value="gallery" /><span class="u-segmented__label">Gallery</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-view" value="map" /><span class="u-segmented__label">Map</span></label>
  </div>
</fieldset>`,
      ],
      [
        "block",
        "Full width",
        "The same choices share the full available width.",
        `<fieldset class="u-segmented u-segmented--block">
  <legend>View</legend>
  <div class="u-segmented__track">
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-block" value="list" checked /><span class="u-segmented__label">List</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-block" value="gallery" /><span class="u-segmented__label">Gallery</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-block" value="map" /><span class="u-segmented__label">Map</span></label>
  </div>
</fieldset>`,
      ],
      [
        "disabled",
        "Disabled option",
        "The unavailable tour format remains visible beside usable choices.",
        `<fieldset class="u-segmented u-segmented--block">
  <legend>Tour format</legend>
  <div class="u-segmented__track">
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-tour" value="in-person" checked /><span class="u-segmented__label">In person</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-tour" value="video" /><span class="u-segmented__label">Live video</span></label>
    <label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="segmented-tour" value="3d" disabled /><span class="u-segmented__label">3D walkthrough</span></label>
  </div>
</fieldset>`,
      ],
    ],
  },

  // --- B03: date, file, slider ---
  date: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Date range",
        "Change the start date; the end date must stay on or after it.",
        `<fieldset class="u-date-range" data-u-date-range>
  <legend>Open house</legend>
  <div class="u-date-range__fields">
    <div class="u-field">
      <label for="date-from">From</label>
      <input id="date-from" name="from" type="date" value="2026-11-14" />
    </div>
    <div class="u-field">
      <label for="date-to">To</label>
      <input id="date-to" name="to" type="date" value="2026-11-15" />
    </div>
    <span class="u-hint">The end date cannot be before the start date.</span>
  </div>
</fieldset>`,
      ],
      [
        "single",
        "Single date",
        "Use the platform calendar picker or enter a date directly.",
        `<div class="u-field">
  <label for="date-closing">Closing date</label>
  <input id="date-closing" name="closing" type="date" min="2026-01-01" value="2026-11-25" />
</div>`,
      ],
      [
        "invalid",
        "Invalid range",
        "Static error example: the end date precedes the start date.",
        `<fieldset class="u-date-range" data-u-date-range>
  <legend>Inspection window</legend>
  <div class="u-date-range__fields">
    <div class="u-field">
      <label for="date-inv-from">From</label>
      <input id="date-inv-from" name="from" type="date" value="2026-11-18" />
    </div>
    <div class="u-field">
      <label for="date-inv-to">To</label>
      <input id="date-inv-to" name="to" type="date" value="2026-11-12" aria-invalid="true" aria-describedby="date-inv-error" />
    </div>
    <span class="u-field__error" id="date-inv-error">Enter an end date on or after November 18, 2026.</span>
  </div>
</fieldset>`,
      ],
      [
        "disabled",
        "Disabled",
        "The date is unavailable while the schedule is under review.",
        `<div class="u-field">
  <label for="date-locked">Possession date</label>
  <input id="date-locked" name="possession" type="date" value="2026-11-25" disabled />
  <span class="u-hint">This schedule is read-only while the event is being reviewed.</span>
</div>`,
      ],
      [
        "narrow",
        "Narrow container",
        "The same range stacks when its container is narrower than 26rem.",
        `<fieldset class="u-date-range" data-u-date-range>
  <legend>Open house</legend>
  <div class="u-date-range__fields">
    <div class="u-field">
      <label for="date-narrow-from">From</label>
      <input id="date-narrow-from" name="from" type="date" value="2026-11-14" />
    </div>
    <div class="u-field">
      <label for="date-narrow-to">To</label>
      <input id="date-narrow-to" name="to" type="date" value="2026-11-15" />
    </div>
  </div>
</fieldset>`,
      ],
    ],
  },

  file: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Choose & clear",
        "Choose a PDF, then clear it. Files stay local; nothing is uploaded.",
        canonicalHtml,
      ],
      [
        "selected",
        "Selected locally",
        "Static document status. Your app owns storage and review; this does not populate a file input.",
        `<div class="u-stack">
  <strong>Listing details</strong>
  <p class="u-file-row" data-u-state="selected">listing-details.pdf · 148 KiB · Selected locally, not uploaded</p>
</div>`,
      ],
      [
        "in-review",
        "In review",
        "Static document status. Your app owns storage and review; this does not populate a file input.",
        `<div class="u-stack">
  <strong>Listing details</strong>
  <p class="u-file-row" data-u-state="in-review">listing-details.pdf · Waiting for team review</p>
</div>`,
      ],
      [
        "done",
        "Reviewed",
        "Static document status. Your app owns storage and review; this does not populate a file input.",
        `<div class="u-stack">
  <strong>Listing details</strong>
  <p class="u-file-row" data-u-state="done">listing-details.pdf · Review complete</p>
</div>`,
      ],
      [
        "rejected",
        "Type & size limit",
        "Choose a non-PDF or a file over 5 MiB to see rejection, then select a valid PDF.",
        `<form>
  <div class="u-field">
    <label for="file-rejected">Listing details (PDF)</label>
    <input id="file-rejected" type="file" accept="application/pdf,.pdf" data-u-file data-u-max-bytes="5242880" aria-describedby="file-rejected-hint file-rejected-status" />
    <span class="u-hint" id="file-rejected-hint">PDF only, up to 5 MiB. File contents are not validated.</span>
    <span id="file-rejected-status" role="status" class="u-file-row" data-u-state="needed">No file selected.</span>
  </div>
  <button class="u-button u-button--quiet" type="reset">Clear selection</button>
</form>`,
      ],
    ],
  },

  slider: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Interactive",
        "Drag the slider or use arrow keys; Home and End reach the limits.",
        `<div class="u-field">
  <label for="slider-demo">Down payment (%) <output for="slider-demo" hidden>20</output></label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="20" />
</div>`,
      ],
      [
        "disabled",
        "Disabled",
        "A locked allocation keeps its value visible.",
        `<div class="u-field">
  <label for="slider-disabled">Saved allocation (locked, %) <output for="slider-disabled" hidden>80</output></label>
  <input type="range" id="slider-disabled" class="u-slider" min="0" max="100" value="80" disabled />
</div>`,
      ],
    ],
  },

  // --- B04: search, combobox ---
  search: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Empty",
        "Enter a query and try clearing it. Search results are supplied by your app.",
        canonicalHtml,
      ],
      [
        "filled",
        "With query",
        "Clear the existing query; focus returns to the input.",
        `<form class="u-search" role="search" action="#search">
  <label class="u-sr" for="search-filled">Search listings</label>
  <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <input
    class="u-search__input"
    id="search-filled"
    name="q"
    type="search"
    value="Maple Grove Park"
    placeholder="City, ZIP or address"
    autocomplete="off"
  />
  <button class="u-icon-button u-search__clear" type="button" aria-label="Clear search">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
  </button>
  <button class="u-button" type="submit">Search</button>
</form>`,
      ],
      [
        "inline",
        "Search field",
        "Type and clear a query. Your app supplies the collection and filtering.",
        `<div class="u-search" role="search" aria-label="Filter transactions">
  <label class="u-sr" for="search-filter">Filter transactions</label>
  <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <input
    class="u-search__input"
    id="search-filter"
    name="filter"
    type="search"
    placeholder="Filter by address or buyer"
    autocomplete="off"
  />
  <button class="u-icon-button u-search__clear" type="button" aria-label="Clear filter" disabled>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
  </button>
</div>`,
      ],
      [
        "disabled",
        "Disabled",
        "Search is unavailable while the archive index is offline.",
        `<form class="u-search" role="search" action="#search">
  <label class="u-sr" for="search-disabled">Search county archive</label>
  <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <input
    class="u-search__input"
    id="search-disabled"
    name="q"
    type="search"
    placeholder="Archive index offline"
    disabled
  />
  <button class="u-button" type="submit" disabled>Search</button>
</form>`,
      ],
    ],
  },

  combobox: {
    stage: "overlay",
    cases: (canonicalHtml) => [
      [
        "default",
        "Typeahead",
        "Type Maple, Canal or 60614, or press Down Arrow to browse the sample places.",
        canonicalHtml,
      ],
      [
        "selected",
        "Chosen value",
        "Clear the chosen neighborhood, then pick another suggestion.",
        `<form class="u-combobox" data-u-combobox action="#select">
  <label for="combobox-chosen">Area or address</label>
  <div class="u-search">
    <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true">
      <use href="dist/icons.svg#u-icon-map-pin" />
    </svg>
    <input
      class="u-search__input"
      id="combobox-chosen"
      name="area"
      type="search"
      value="Canal District"
      list="combobox-chosen-list"
      autocomplete="off"
      aria-describedby="combobox-chosen-hint"
    />
    <button class="u-icon-button u-search__clear" type="button" aria-label="Clear area">
      <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
    </button>
    <button class="u-button" type="submit">Search</button>
  </div>
  <input type="hidden" name="area-id" value="Canal District" data-u-combobox-value />
  <datalist id="combobox-chosen-list">
    <option value="Maple Grove Park">Neighborhood</option>
    <option value="Canal District">Neighborhood</option>
    <option value="Harbor Commons">Neighborhood</option>
    <option value="Founders Square">Neighborhood</option>
    <option value="60614">ZIP code</option>
    <option value="412 Cedar Lane">Address</option>
  </datalist>
  <span class="u-hint" id="combobox-chosen-hint">A neighborhood, city, ZIP code or street address.</span>
</form>`,
      ],
      [
        "no-matches",
        "No matches",
        "Focus the unmatched query, then clear it and type Maple to recover.",
        `<form class="u-combobox" data-u-combobox action="#select">
  <label for="combobox-empty">Area or address</label>
  <div class="u-search">
    <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true">
      <use href="dist/icons.svg#u-icon-map-pin" />
    </svg>
    <input
      class="u-search__input"
      id="combobox-empty"
      name="area"
      type="search"
      value="99999"
      list="combobox-empty-list"
      autocomplete="off"
    />
    <button class="u-icon-button u-search__clear" type="button" aria-label="Clear area">
      <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
    </button>
    <button class="u-button" type="submit">Search</button>
  </div>
  <datalist id="combobox-empty-list">
    <option value="Maple Grove Park">Neighborhood</option>
    <option value="Canal District">Neighborhood</option>
    <option value="Harbor Commons">Neighborhood</option>
    <option value="Founders Square">Neighborhood</option>
    <option value="60614">ZIP code</option>
    <option value="412 Cedar Lane">Address</option>
  </datalist>
</form>`,
      ],
    ],
  },

  // --- B05: dialog, sheet ---
  dialog: {
    stage: "cluster",
    cases: () => [
      [
        "default",
        "Confirmation",
        "Open the confirmation, choose an action, then check where focus returns. No offer is changed.",
        `<div class="u-stack">
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-open="example-dialog" hidden>Review offer</button>
    <noscript><p>Offer details: the counter offer is $638,000 on The Northfield Brick Bungalow. This preview does not accept or change an offer.</p></noscript>
  </div>
  <p class="u-hint" id="example-dialog-status" role="status">No action taken.</p>
</div>
<dialog id="example-dialog" class="u-dialog" aria-labelledby="example-dialog-title" aria-describedby="example-dialog-description">
  <header class="u-overlay__header">
    <h2 id="example-dialog-title" class="u-overlay__title">Accept this offer?</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p id="example-dialog-description">Accept the $638,000 counter offer on The Northfield Brick Bungalow.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Accept offer</button>
  </footer>
</dialog>`,
      ],
      [
        "danger",
        "Destructive",
        "Preview a destructive confirmation. No listing is deleted.",
        `<div class="u-stack">
  <div class="u-actions">
    <button type="button" class="u-button u-button--danger" data-u-dialog-open="example-dialog-danger" hidden>Delete draft</button>
    <noscript><p>Draft deletion details: deleting a draft removes the listing and its notes and cannot be undone. This preview does not delete a listing.</p></noscript>
  </div>
  <p class="u-hint" id="example-dialog-danger-status" role="status">No action taken.</p>
</div>
<dialog id="example-dialog-danger" class="u-dialog u-dialog--danger" role="alertdialog" aria-labelledby="example-dialog-danger-title" aria-describedby="example-dialog-danger-description">
  <header class="u-overlay__header">
    <h2 id="example-dialog-danger-title" class="u-overlay__title"><span class="u-status" data-u-status="danger" aria-hidden="true"></span>Delete this draft listing?</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p id="example-dialog-danger-description">The draft listing and its notes are removed. This cannot be undone.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Keep draft</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-close="deleted">Delete draft</button>
  </footer>
</dialog>`,
      ],
      [
        "wide",
        "Wide dialog",
        "A wider dialog gives a listing summary more room. Closing it changes nothing.",
        `<div class="u-stack">
  <div class="u-actions">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-open="dialog-terms" hidden>Review listing summary</button>
    <noscript><p>Listing summary: The Northfield Brick Bungalow is listed at $640,000 with three bedrooms, two bathrooms and 2,180 sq ft. The covered porch connects to the living room; the kitchen opens toward the rear yard.</p></noscript>
  </div>
  <p class="u-hint" id="dialog-terms-status" role="status">No action taken.</p>
</div>
<dialog id="dialog-terms" class="u-dialog u-dialog--wide" aria-labelledby="dialog-terms-title">
  <header class="u-overlay__header">
    <h2 id="dialog-terms-title" class="u-overlay__title">Listing summary</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p>The Northfield Brick Bungalow is listed at $640,000 with three bedrooms, two bathrooms and 2,180 sq ft. The covered porch connects to the living room; the kitchen opens toward the rear yard.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Close</button>
    <button type="button" class="u-button" data-u-dialog-close="acknowledged">Finish review</button>
  </footer>
</dialog>`,
      ],
    ],
  },

  sheet: {
    stage: "cluster",
    cases: (canonicalHtml) => [
      [
        "default",
        "Filter controls",
        "Open the drawer and change the controls. Your app applies the filters; Done closes this preview.",
        `<a class="u-button" href="#sheet-filters" data-u-sheet-open="sheet-filters">Open filters</a>
<section class="u-sheet" id="sheet-filters" aria-labelledby="sheet-filters-title">
  <header class="u-overlay__header"><h2 id="sheet-filters-title" class="u-overlay__title">Listing filters</h2></header>
  <div class="u-stack">
    <div class="u-field">
      <label for="sheet-price">Maximum price</label>
      <span class="u-select"><select id="sheet-price" name="price"><option value="">Any price</option><option value="650000">$650,000</option><option value="900000">$900,000</option></select></span>
    </div>
    <fieldset class="u-choice-group"><legend>Property type</legend>
      <label class="u-choice"><input type="checkbox" name="sheet-type" value="house" checked /> House</label>
      <label class="u-choice"><input type="checkbox" name="sheet-type" value="condo" /> Condo</label>
    </fieldset>
  </div>
  <footer class="u-overlay__footer"><button type="button" class="u-button" data-u-sheet-close hidden>Done</button></footer>
</section>`,
      ],
      [
        "details",
        "Listing notes",
        "Open a short notes sheet, then dismiss it to return to the trigger.",
        `<a class="u-button u-button--quiet" href="#sheet-notes" data-u-sheet-open="sheet-notes">Listing notes</a>
<section class="u-sheet" id="sheet-notes" aria-labelledby="sheet-notes-title">
  <header class="u-overlay__header">
    <h2 id="sheet-notes-title" class="u-overlay__title">Listing notes</h2>
  </header>
  <p>The covered porch leads to the living room. The rear yard is reached through the kitchen.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button" data-u-sheet-close hidden>Done</button>
  </footer>
</section>`,
      ],
    ],
  },

  // --- B06: popover, tooltip, context-menu ---
  popover: {
    stage: "cluster",
    cases: (canonicalHtml) => [
      [
        "default",
        "Anchored note",
        "Open the note, then dismiss it with Escape or an outside click.",
        canonicalHtml,
      ],
      [
        "close-header",
        "With close button",
        "Longer notes can include an explicit close control.",
        `<button type="button" class="u-button u-button--quiet" popovertarget="popover-taxes">About this estimate</button>
<div class="u-popover" id="popover-taxes" popover>
  <header class="u-overlay__header">
    <h2 class="u-overlay__title">Estimated value</h2>
    <button type="button" class="u-icon-button u-overlay__close" popovertarget="popover-taxes" popovertargetaction="hide" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p>An estimate is a guide, not an appraisal. Check the listing details for the source and date.</p>
</div>`,
      ],
      [
        "facts",
        "Structured facts",
        "Open a compact reference list without leaving the page.",
        `<button type="button" class="u-button u-button--quiet" popovertarget="popover-hoa">HOA coverage</button>
<div class="u-popover" id="popover-hoa" popover>
  <header class="u-overlay__header">
    <h2 class="u-overlay__title">Monthly assessment ($340)</h2>
  </header>
  <dl class="u-facts">
    <dt>Includes</dt>
    <dd>Water, snow removal, exterior tuckpointing</dd>
    <dt>Reserves</dt>
    <dd>$142,000 funded</dd>
  </dl>
</div>`,
      ],
    ],
  },

  tooltip: {
    stage: "cluster",
    cases: (canonicalHtml) => [
      [
        "default",
        "Button description",
        "Hover or focus the control; Escape dismisses its description.",
        canonicalHtml,
      ],
      [
        "icon-button",
        "Icon control",
        "An icon control has its own accessible name, with supplementary help on focus or hover.",
        `<div class="u-cluster">
  <button type="button" class="u-icon-button" aria-label="Bookmark listing" aria-describedby="tooltip-bookmark" aria-pressed="false">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
  </button>
  <span class="u-tooltip" id="tooltip-bookmark" role="tooltip" popover="manual">Mark this listing for comparison.</span>
</div>`,
      ],
      [
        "long-copy",
        "Multi-line",
        "Supplementary help wraps over several lines; required instructions belong in the page.",
        `<button type="button" class="u-button u-button--quiet" aria-describedby="tooltip-escrow">About listing estimates</button>
<span class="u-tooltip" id="tooltip-escrow" role="tooltip" popover="manual">Estimates use the available listing details and may change when those details are updated.</span>`,
      ],
    ],
  },

  "context-menu": {
    stage: "cluster",
    cases: (canonicalHtml) => [
      [
        "default",
        "Direct & context",
        "Right-click, press Shift+F10 or use the opener. Actions report a local selection only.",
        `<div class="u-stack">
${canonicalHtml}
</div>`,
      ],
      [
        "packet",
        "Document actions",
        "Choose a sample action; nothing is downloaded or sent.",
        `<div class="u-stack">
  <div>
    <button type="button" class="u-button u-button--quiet" data-u-context-menu="context-packet" data-u-context-open>Document actions</button>
  </div>
  <div id="context-packet" class="u-context-menu" popover="manual" role="menu" aria-label="Document actions">
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="download">Download PDF</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="share">Share with team</button>
    <button type="button" role="menuitem" tabindex="-1" disabled>Replace document (locked)</button>
  </div>
  <p class="u-hint" id="context-packet-status" role="status">No action taken.</p>
</div>`,
      ],
    ],
  },

  // --- B07: toast, feedback ---
  toast: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "With Undo",
        "Archive a listing in this preview, then Undo. No saved data changes.",
        `<div class="u-stack">
  <div>
    <button type="button" class="u-button" id="toast-archive">Show toast with Undo</button>
  </div>
  <p class="u-hint" id="toast-status" role="status">Listing is active.</p>
</div>
<div class="u-toaster" role="status" aria-live="polite"></div>
<script type="module" src="toast-example.js" data-toast-example></script>`,
      ],
      [
        "status-only",
        "Notice",
        "Show a notice without an action. It dismisses without moving focus.",
        `<div class="u-stack">
  <div>
    <button type="button" class="u-button u-button--quiet" id="toast-save-search">Show notice</button>
  </div>
  <p class="u-hint" id="toast-status" role="status">No notice shown yet.</p>
</div>
<div class="u-toaster" role="status" aria-live="polite"></div>
<script type="module" src="toast-example.js" data-toast-example></script>`,
      ],
      [
        "near",
        "Near control",
        "Show a notice beside its trigger on wider screens; phones use the viewport placement.",
        `<div class="u-stack">
  <div>
    <button type="button" class="u-button u-button--quiet" id="toast-copy-link">Show nearby notice</button>
  </div>
  <p class="u-hint" id="toast-status" role="status">No notice shown yet.</p>
</div>
<div class="u-toaster" role="status" aria-live="polite"></div>
<script type="module" src="toast-example.js" data-toast-example></script>`,
      ],
      [
        "top-end",
        "Top-end corner",
        "Show a notice in the top-end corner.",
        `<div class="u-stack">
  <div>
    <button type="button" class="u-button u-button--quiet" id="toast-send-request">Show corner notice</button>
  </div>
  <p class="u-hint" id="toast-status" role="status">No notice shown yet.</p>
</div>
<div class="u-toaster" data-u-toast-placement="top-end" role="status" aria-live="polite"></div>
<script type="module" src="toast-example.js" data-toast-example></script>`,
      ],
    ],
  },

  feedback: {
    stage: "measure",
    anchor: "documents",
    cases: () => [
      [
        "default",
        "Info",
        "Informational guidance stays in the reading flow.",
        `<p class="u-callout">Showings start Saturday at 10:00 AM.</p>`,
      ],
      [
        "success",
        "Success",
        "A completed step can be confirmed in place.",
        `<p class="u-callout u-callout--success">Offer saved for The Northfield Brick Bungalow.</p>`,
      ],
      [
        "warning",
        "Warning",
        "Name the missing work and give a clear next step.",
        `<div class="u-callout u-callout--warning">
  <strong class="u-callout__lead">Two listing details are missing.</strong>
  <p>Add the floor area and year built before publishing.</p>
</div>`,
      ],
      [
        "danger",
        "Danger",
        "Explain the failure and how to recover.",
        `<div class="u-callout u-callout--danger" role="alert">
  <strong class="u-callout__lead">The inspection report could not be attached.</strong>
  <p>Choose an unprotected PDF and try again. Your other entries have been kept.</p>
</div>`,
      ],
    ],
  },

  // --- B08: progress, skeleton, empty ---
  progress: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Native meter",
        "A determinate meter shows a known amount of completed work.",
        `<div class="u-stack">
  <div class="u-between"><label for="photo-progress">Preparing listing photos</label><span>40%</span></div>
  <progress class="u-meter" id="photo-progress" value="40" max="100">40%</progress>
</div>`,
      ],
      [
        "progress-bar",
        "Progress bar",
        "A custom progressbar exposes the same 65% value visually and to assistive technology.",
        `<div class="u-stack">
  <div class="u-between">
    <span id="upload-progress-label">Uploading appraisal packet</span>
    <span class="u-muted">65%</span>
  </div>
  <div class="u-progress" role="progressbar" aria-labelledby="upload-progress-label" aria-valuenow="65" aria-valuemin="0" aria-valuemax="100">
    <span></span>
  </div>
</div>`,
      ],
      [
        "indeterminate",
        "Indeterminate",
        "When the total is unknown, omit the numeric value.",
        `<div class="u-stack">
  <span id="sync-progress-label">Preparing listing details…</span>
  <div class="u-progress" role="progressbar" aria-labelledby="sync-progress-label">
    <span></span>
  </div>
</div>`,
      ],
      [
        "checklist",
        "Step states",
        "Completed, active and pending steps use words and distinct markers.",
        `<div class="u-stack">
  <div class="u-check" data-u-state="done">
    <span class="u-check__status" aria-hidden="true"></span>
    <span>
      <span class="u-check__title">Attorney review</span>
      <span class="u-check__detail">Done</span>
    </span>
  </div>
  <div class="u-check" data-u-state="progress">
    <span class="u-check__status" aria-hidden="true"></span>
    <span>
      <span class="u-check__title">Radon &amp; structural inspection</span>
      <span class="u-check__detail">In progress</span>
    </span>
  </div>
  <div class="u-check">
    <span class="u-check__status" aria-hidden="true"></span>
    <span>
      <span class="u-check__title">Final walkthrough</span>
      <span class="u-check__detail">Scheduled for Friday</span>
    </span>
  </div>
</div>`,
      ],
    ],
  },

  skeleton: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Busy panel",
        "A busy region keeps its content footprint while one status line announces loading.",
        `<section class="u-panel" aria-labelledby="skeleton-title" aria-busy="true">
  <h3 id="skeleton-title" class="u-section-heading">Recent activity</h3>
  <p class="u-hint" role="status">Loading…</p>
  <div class="u-stack" data-u-loading aria-hidden="true">
    <div class="u-skeleton u-skeleton--block"></div>
    <div class="u-skeleton u-skeleton--text"><span></span><span></span><span></span></div>
  </div>
</section>`,
      ],
      [
        "arrive",
        "Arrival animation",
        "Replay the content entrance. This example does not simulate a request or replace a skeleton.",
        `<section class="u-panel" aria-labelledby="arrive-title">
  <h3 id="arrive-title" class="u-section-heading">Latest messages</h3>
  <div class="u-stack" id="arrive-demo" data-u-arrive>
    <p>Offer accepted on 14 Maple Court.</p>
    <p>Inspection moved to Thursday at 10:00.</p>
    <p>New photos added to 9 Harbor Lane.</p>
  </div>
  <button class="u-button u-button--quiet" type="button" data-u-arrive-replay="arrive-demo">Replay</button>
</section>`,
      ],
      [
        "shapes",
        "Avatar & lines",
        "Combine an avatar and text placeholders for a compact profile row.",
        `<section class="u-panel" aria-labelledby="skeleton-agent-title" aria-busy="true">
  <h3 id="skeleton-agent-title" class="u-section-heading">Assigned managing broker</h3>
  <p class="u-hint" role="status">Loading broker profile…</p>
  <div class="u-cluster" data-u-loading aria-hidden="true">
    <span class="u-skeleton u-skeleton--avatar"></span>
    <div class="u-skeleton u-skeleton--text"><span></span><span></span></div>
  </div>
</section>`,
      ],
    ],
  },

  empty: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Nothing yet",
        "A new collection explains what belongs here and how to begin.",
        `<div class="u-empty">
  <p class="u-heading">No documents yet</p>
  <p>Upload the pre-approval letter to start.</p>
</div>`,
      ],
      [
        "no-matches",
        "No filter matches",
        "Explain which criteria to change. Your app supplies filter reset and results.",
        `<div class="u-empty">
  <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <p class="u-heading">No homes match these filters</p>
  <p>Try widening the price ceiling or including two-flat buildings in Northfield.</p>
</div>`,
      ],
      [
        "failure",
        "Request failed",
        "A failed request is distinct from an empty collection. Your app supplies retry handling.",
        `<div class="u-empty u-empty--failure">
  <p class="u-heading">Documents could not be loaded</p>
  <p>The request did not finish. Check your connection and try again.</p>
</div>`,
      ],
      [
        "compact",
        "Compact",
        "The compact variant fits a narrow sidebar or drawer.",
        `<div class="u-empty u-empty--compact">
  <p class="u-heading">No saved notes</p>
  <p>Notes you add during a tour appear here.</p>
</div>`,
      ],
    ],
  },

  // --- B09: panel, status ---
  panel: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Neutral",
        "Group related content without assigning a status.",
        `<div class="u-panel">
  <p class="u-heading">Closing checklist</p>
  <p>Four documents are tracked for The Northfield Brick Bungalow.</p>
</div>`,
      ],
      [
        "warning",
        "Warning",
        "Call attention to unfinished work.",
        `<div class="u-panel u-panel--warning">
  <p class="u-heading">Floor area missing</p>
  <p>Add the living area before publishing the listing.</p>
</div>`,
      ],
      [
        "info-success",
        "Info",
        "Guidance is distinct from a completed step or a warning.",
        `<div class="u-panel u-panel--info">
  <p class="u-heading">Listing draft ready</p>
  <p>Review the photos and description before publishing.</p>
</div>`,
      ],
      [
        "success",
        "Success",
        "A completed step gets a confirmation in the same panel structure.",
        `<div class="u-panel u-panel--success">
  <p class="u-heading">Listing details complete</p>
  <p>The photos and description are ready for review.</p>
</div>`,
      ],
      [
        "danger",
        "Danger",
        "Explain a blocking failure and its next step.",
        `<div class="u-panel u-panel--danger">
  <p class="u-heading">Listing could not be saved</p>
  <p>Your entries are kept. Check the connection and try saving again.</p>
</div>`,
      ],
    ],
  },

  status: {
    stage: "cluster",
    cases: (canonicalHtml) => [
      [
        "default",
        "Status & feature",
        "Status tags have distinct markers; a neutral feature tag carries no status meaning.",
        `<div class="u-cluster">
  <span class="u-tag u-tag--ok">Active</span>
  <span class="u-tag u-tag--info">Under contract</span>
  <span class="u-tag u-tag--warn">Attorney review</span>
  <span class="u-tag u-tag--danger">Withdrawn</span>
  <span class="u-tag u-tag--neutral">Sold</span>
  <span class="u-tag">Brick two-flat</span>
</div>`,
      ],
      [
        "status-dot",
        "Standalone marker",
        "Use the same markers beside text without a tag border.",
        `<div class="u-stack">
  <p><span class="u-status" data-u-status="ok" aria-hidden="true"></span> Photos ready</p>
  <p><span class="u-status" data-u-status="warn" aria-hidden="true"></span> Floor area needed</p>
  <p><span class="u-status" data-u-status="danger" aria-hidden="true"></span> Photo upload failed</p>
  <p><span class="u-status" data-u-status="info" aria-hidden="true"></span> Review scheduled</p>
</div>`,
      ],
      [
        "long-label",
        "Long label",
        "Long tags wrap between words within the available width.",
        `<div class="u-stack">
  <div>
    <span class="u-tag u-tag--warn">Waiting for the updated floor plan and property photos</span>
  </div>
  <div>
    <span class="u-tag u-tag--info">Listing description ready for team review</span>
  </div>
</div>`,
      ],
    ],
  },

  // --- B10: navbar, navigation, breadcrumbs ---
  navbar: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Desktop bar",
        "Header navigation marks one current destination. Replace the sample links with your site routes.",
        `<header class="u-shell-header">
  <strong>Draftline Realty</strong>
  <nav class="u-navbar" aria-label="Main">
    <button type="button" class="u-navbar__toggle" aria-expanded="false" aria-controls="navbar-list" hidden>
      Menu
    </button>
    <ul class="u-navbar__list" id="navbar-list">
      <li><a href="#buy" aria-current="page">Buy</a></li>
      <li><a href="#rent">Rent</a></li>
      <li><a href="#sell">Sell</a></li>
      <li><a href="#about">About</a></li>
    </ul>
  </nav>
</header>`,
      ],
      [
        "narrow",
        "Compact disclosure",
        "A narrow header reveals the Menu control. Open it, then close with Escape.",
        `<header class="u-shell-header">
  <strong>Draftline Realty</strong>
  <nav class="u-navbar" aria-label="Main">
    <button type="button" class="u-navbar__toggle" aria-expanded="false" aria-controls="navbar-narrow-list" hidden>
      Menu
    </button>
    <ul class="u-navbar__list" id="navbar-narrow-list">
      <li><a href="#buy" aria-current="page">Buy</a></li>
      <li><a href="#rent">Rent</a></li>
      <li><a href="#sell">Sell</a></li>
      <li><a href="#about">About</a></li>
    </ul>
  </nav>
</header>`,
      ],
    ],
  },

  navigation: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Section rail",
        "A section rail marks the current destination. Replace the sample links with your site routes.",
        canonicalHtml,
      ],
      [
        "long-label",
        "Long labels",
        "Long destination names wrap in a constrained sidebar.",
        `<nav class="u-nav" aria-label="Listing sections">
  <a href="#navigation" aria-current="page"><span>Property details and room measurements</span></a>
  <a href="#navigation"><span>Photo gallery and floor plans</span></a>
  <a href="#navigation"><span>Neighborhood guide and nearby transport</span></a>
</nav>`,
      ],
    ],
  },

  breadcrumbs: {
    stage: "wide",
    cases: (canonicalHtml) => [
      [
        "default",
        "Hierarchy trail",
        "Show the path to the current listing. Sample links should be replaced with your routes.",
        canonicalHtml,
      ],
      [
        "full",
        "Always full trail",
        "Keep every ancestor visible when the container narrows.",
        `<nav class="u-breadcrumbs u-breadcrumbs--full" aria-label="Breadcrumb">
  <ol>
    <li><a href="#home">Home</a></li>
    <li><a href="#listings">Listings</a></li>
    <li><a href="#area">Maple Grove Park</a></li>
    <li><a aria-current="page">The Northfield Brick Bungalow</a></li>
  </ol>
</nav>`,
      ],
      [
        "narrow",
        "Compact back link",
        "The same trail collapses to its parent link in a container narrower than 30rem.",
        `<nav class="u-breadcrumbs" aria-label="Breadcrumb">
  <ol>
    <li><a href="#home">Home</a></li>
    <li><a href="#listings">Listings</a></li>
    <li><a href="#area">Maple Grove Park</a></li>
    <li><a aria-current="page">The Northfield Brick Bungalow</a></li>
  </ol>
</nav>`,
      ],
    ],
  },

  // --- B11: tabs, pagination ---
  tabs: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Three panels",
        "Switch listing sections with arrow keys, Home and End. Without script, every section stays readable.",
        canonicalHtml,
      ],
      [
        "explicit-list",
        "Preselected panel",
        "Start with Costs selected; without script, all three sections remain readable.",
        `<div class="u-tabs" data-u-tabs-label="Listing details">
  <div class="u-tabs__list"></div>
  <section class="u-tabs__panel" id="tabs-summary">
    <h3 class="u-tabs__heading">Overview</h3>
    <p>A three-bedroom brick bungalow with a covered porch, a short walk from the park.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-taxes" data-u-selected>
    <h3 class="u-tabs__heading">Costs</h3>
    <p>Estimated monthly costs: mortgage, taxes and insurance.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-riders">
    <h3 class="u-tabs__heading">Documents</h3>
    <p>No documents yet.</p>
  </section>
</div>`,
      ],
      [
        "many-tabs",
        "Scrollable strip",
        "A longer section list scrolls horizontally; arrow-key navigation keeps the active tab visible.",
        `<div class="u-tabs" data-u-tabs-label="Property sections">
  <section class="u-tabs__panel" id="tabs-many-overview">
    <h3 class="u-tabs__heading">Overview</h3>
    <p>Brick two-flat in Lincoln Square with separate gas forced-air mechanicals.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-many-financials">
    <h3 class="u-tabs__heading">Rent roll &amp; expenses</h3>
    <p>Gross scheduled rent $4,850/month across Unit 1 and Unit 2.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-many-disclosures">
    <h3 class="u-tabs__heading">Listing documents</h3>
    <p>The floor plan and room measurements are available for review.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-many-history">
    <h3 class="u-tabs__heading">Deed &amp; permit history</h3>
    <p>Roof tear-off permit finalized in 2021; masonry parapet tuckpointed in 2023.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-many-schools">
    <h3 class="u-tabs__heading">Neighborhood &amp; transit</h3>
    <p>Three blocks from the Western Brown Line station and Winnemac Park.</p>
  </section>
</div>`,
      ],
    ],
  },

  pagination: {
    stage: "wide",
    cases: (canonicalHtml) => [
      [
        "default",
        "Middle page",
        "The current page is marked in a sample link sequence; your app supplies destinations and results.",
        canonicalHtml,
      ],
      [
        "first-page",
        "First page",
        "Previous is unavailable at the start of the sequence.",
        `<nav class="u-pagination" aria-label="Pagination">
  <ul>
    <li><a class="u-pagination__prev" aria-disabled="true">Previous</a></li>
    <li><a href="#page-1" aria-current="page">1</a></li>
    <li><a href="#page-2">2</a></li>
    <li><a href="#page-3">3</a></li>
    <li class="u-pagination__gap" aria-hidden="true">…</li>
    <li><a href="#page-12">12</a></li>
    <li class="u-pagination__status">Page 1 of 12</li>
    <li><a class="u-pagination__next" href="#page-2" rel="next">Next</a></li>
  </ul>
</nav>`,
      ],
      [
        "last-page",
        "Last page",
        "Next is unavailable at the end of the sequence.",
        `<nav class="u-pagination" aria-label="Pagination">
  <ul>
    <li><a class="u-pagination__prev" href="#page-11" rel="prev">Previous</a></li>
    <li><a href="#page-1">1</a></li>
    <li class="u-pagination__gap" aria-hidden="true">…</li>
    <li><a href="#page-10">10</a></li>
    <li><a href="#page-11">11</a></li>
    <li><a href="#page-12" aria-current="page">12</a></li>
    <li class="u-pagination__status">Page 12 of 12</li>
    <li><a class="u-pagination__next" aria-disabled="true">Next</a></li>
  </ul>
</nav>`,
      ],
      [
        "narrow",
        "Compact status",
        "Below 30rem of host width, page numbers give way to the compact status. Your app supplies page URLs.",
        canonicalHtml,
      ],
    ],
  },

  // --- B12: facts, property, stats ---
  facts: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Two-column",
        "Pair values with units and any qualifier beside them.",
        `<dl class="u-facts">
  <dt>Property type</dt>
  <dd>Brick bungalow</dd>
  <dt>Lot</dt>
  <dd>3,750 sq ft</dd>
  <dt>Estimated value</dt>
  <dd>$640,000<span class="u-facts__note">Estimated, not an appraisal</span></dd>
  <dt>2025 property tax</dt>
  <dd>$11,420<span class="u-facts__note">Includes homeowner exemption</span></dd>
</dl>`,
      ],
      [
        "missing-values",
        "Missing & zero states",
        "Unknown, not applicable, zero and withheld are different facts.",
        `<dl class="u-facts">
  <dt>Roof replaced</dt>
  <dd data-u-state="unknown"><span aria-hidden="true">—</span><span class="u-sr">Unknown</span></dd>
  <dt>HOA fee</dt>
  <dd data-u-state="not-applicable">Not applicable</dd>
  <dt>Back taxes</dt>
  <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  <dt>Seller's reserve</dt>
  <dd data-u-state="withheld">Withheld</dd>
</dl>`,
      ],
      [
        "stacked",
        "Stacked",
        "Each label sits directly above its value.",
        `<dl class="u-facts u-facts--stacked">
  <dt>Listing agent</dt>
  <dd>Imogen Tallowby</dd>
  <dt>Brokerage</dt>
  <dd>Draftline Realty</dd>
  <dt>Office</dt>
  <dd>Northfield</dd>
</dl>`,
      ],
    ],
  },

  property: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Known facts",
        "Price, facts and overview describe one listing. Saving changes only the local pressed state.",
        `<section class="u-property" aria-labelledby="prop-bungalow-title">
  <div>
    <h3 id="prop-bungalow-title" class="u-section-heading">The Northfield Brick Bungalow</h3>
    <span class="u-tag u-tag--ok">Active</span>
    <p class="u-property__price">$640,000</p>
    <dl class="u-property__facts">
      <div><dt>Living area</dt><dd>2,180 sq ft</dd></div>
      <div><dt>Lot size</dt><dd>3,750 sq ft</dd></div>
      <div><dt>Layout</dt><dd>3 beds · 2 baths</dd></div>
      <div><dt>Year built</dt><dd>1928</dd></div>
      <div><dt>Address</dt><dd>1842 Ridgewood Lane, Northfield, IL</dd></div>
    </dl>
  </div>
  <div class="u-property__overview">
    <h4 class="u-section-heading">Overview</h4>
    <p>Face-brick bungalow with a deep covered porch, oak millwork and a finished attic dormer two blocks from Maple Grove Park.</p>
    <div class="u-actions">
      <button type="button" class="u-button" aria-pressed="false">Save to shortlist</button>
    </div>
  </div>
</section>`,
      ],
      [
        "partial",
        "Partial data",
        "The same listing keeps unknown measurements explicit instead of substituting zero.",
        `<section class="u-property" aria-labelledby="prop-partial-title">
  <div>
    <h3 id="prop-partial-title" class="u-section-heading">The Northfield Brick Bungalow</h3>
    <span class="u-tag u-tag--ok">Active</span>
    <p class="u-property__price">$640,000</p>
    <dl class="u-property__facts">
      <div><dt>Living area</dt><dd>Unknown</dd></div>
      <div><dt>Lot size</dt><dd>3,750 sq ft</dd></div>
      <div><dt>Layout</dt><dd>3 beds · 2 baths</dd></div>
      <div><dt>Year built</dt><dd>Unknown</dd></div>
      <div><dt>Address</dt><dd>1842 Ridgewood Lane, Northfield, IL</dd></div>
    </dl>
  </div>
  <div class="u-property__overview">
    <h4 class="u-section-heading">Overview</h4>
    <p>Face-brick bungalow with a deep covered porch, oak millwork and a finished attic dormer two blocks from Maple Grove Park.</p>
    <div class="u-actions">
      <button type="button" class="u-button" aria-pressed="false">Save to shortlist</button>
    </div>
  </div>
</section>`,
      ],
      [
        "stacked",
        "Stacked",
        "The same listing places its overview below the facts.",
        `<section class="u-property u-property--stacked" aria-labelledby="prop-stacked-title">
  <div>
    <h3 id="prop-stacked-title" class="u-section-heading">The Northfield Brick Bungalow</h3>
    <span class="u-tag u-tag--ok">Active</span>
    <p class="u-property__price">$640,000</p>
    <dl class="u-property__facts">
      <div><dt>Living area</dt><dd>2,180 sq ft</dd></div>
      <div><dt>Lot size</dt><dd>3,750 sq ft</dd></div>
      <div><dt>Layout</dt><dd>3 beds · 2 baths</dd></div>
      <div><dt>Year built</dt><dd>1928</dd></div>
      <div><dt>Address</dt><dd>1842 Ridgewood Lane, Northfield, IL</dd></div>
    </dl>
  </div>
  <div class="u-property__overview">
    <h4 class="u-section-heading">Overview</h4>
    <p>Face-brick bungalow with a deep covered porch, oak millwork and a finished attic dormer two blocks from Maple Grove Park.</p>
    <div class="u-actions">
      <button type="button" class="u-button" aria-pressed="false">Save to shortlist</button>
    </div>
  </div>
</section>`,
      ],
    ],
  },

  stats: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Headline & deltas",
        "Headline figures carry units and a comparison period for each change.",
        `<dl class="u-stats">
  <div class="u-stat">
    <dt>Active listings</dt>
    <dd>128</dd>
    <dd class="u-stat__delta" data-u-trend="up" data-u-tone="positive">
      <span><span class="u-sr">Up </span>+4.2% since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>Days on market</dt>
    <dd>41</dd>
    <dd class="u-stat__delta" data-u-trend="down">
      <span><span class="u-sr">Down </span>−3 days since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>List-to-sale ratio</dt>
    <dd>98.6%</dd>
    <dd class="u-stat__delta" data-u-trend="flat">
      <span><span class="u-sr">Unchanged </span>0.0% since last month</span>
    </dd>
  </div>
</dl>`,
      ],
      [
        "missing-states",
        "Missing & zero",
        "Keep missing information distinct from a measured zero.",
        `<dl class="u-stats">
  <div class="u-stat">
    <dt>Closed this quarter</dt>
    <dd data-u-state="unknown">Unknown</dd>
    <dd class="u-stat__note">Counts arrive after month end</dd>
  </div>
  <div class="u-stat">
    <dt>Pending fees</dt>
    <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  </div>
  <div class="u-stat">
    <dt>Referral volume</dt>
    <dd data-u-state="not-applicable">Not applicable</dd>
  </div>
  <div class="u-stat">
    <dt>Owner contact</dt>
    <dd data-u-state="withheld">Withheld</dd>
  </div>
</dl>`,
      ],
      [
        "loading",
        "Loading",
        "Unfinished figures say Loading rather than displaying a fabricated number.",
        `<dl class="u-stats">
  <div class="u-stat">
    <dt>Active listings</dt>
    <dd>128</dd>
  </div>
  <div class="u-stat" aria-busy="true">
    <dt>Saved searches</dt>
    <dd>Loading</dd>
  </div>
  <div class="u-stat" aria-busy="true">
    <dt>Listing updates</dt>
    <dd>Loading</dd>
  </div>
</dl>`,
      ],
    ],
  },

  // --- B13: review, activity, identity ---
  review: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Review bar",
        "Read the draft, approve or reject it, then Undo. Decisions are local; nothing is published.",
        `<!-- Decisions in this preview are local. Your app handles uniform:review and waitUntil for persistence. -->
<section class="u-review" aria-labelledby="review-title" data-u-undo="10000" data-u-applied="Approved in this preview. Undo is available for 10 seconds.">
  <h2 class="u-review__title" id="review-title">Review listing description</h2>
  <p class="u-provenance" data-u-source="agent"><span class="u-provenance__who">Drafted by agent</span><span class="u-provenance__source">Listing details</span></p>
  <p>A three-bedroom brick bungalow with a covered porch, oak millwork and a private rear yard.</p>
  <div class="u-review__actions" role="group" aria-label="Review actions">
    <div class="u-review__action">
      <button type="button" class="u-button" data-u-review="approve" aria-describedby="review-approve">Approve draft</button>
      <p class="u-review__effect" id="review-approve">Mark this draft approved in the preview.</p>
    </div>
    <div class="u-review__action">
      <button type="button" class="u-button u-button--quiet" data-u-review="reject" aria-describedby="review-reject">Reject draft</button>
      <p class="u-review__effect" id="review-reject">Reject this draft in the preview; nothing is published.</p>
    </div>
  </div>
  <p class="u-review__status" role="status"></p>
</section>`,
      ],
      [
        "needs-review",
        "Needs review",
        "A changed value is marked for review beside its before-and-after values.",
        `<div class="u-diff" role="group" aria-label="Changes to listing fields">
  <div class="u-diff__field" data-u-needs-review>
    <p class="u-diff__name">List price <span class="u-tag u-tag--warn u-review-mark">Needs review</span></p>
    <p class="u-diff__before">
      <del class="u-diff__del"><span class="u-sr">Removed: </span>$645,000</del>
    </p>
    <p class="u-diff__after">
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>$638,000</ins>
    </p>
  </div>
</div>`,
      ],
      [
        "diff-inline",
        "Inline diff",
        "Insertions and deletions identify the changed words in one passage.",
        `<div class="u-diff" role="group" aria-label="Changes to the subject line">
  <p class="u-diff__text">
    Offer for
    <del class="u-diff__del"><span class="u-sr">Removed: </span>14 Oak Avenue</del>
    <ins class="u-diff__ins"><span class="u-sr">Added: </span>1842 Ridgewood Lane</ins>
    is attached
  </p>
</div>`,
      ],
      [
        "diff-split",
        "Split diff",
        "Compare the same passage side by side when space allows.",
        `<div class="u-diff u-diff--split" role="group" aria-label="Changes to the listing description">
  <div class="u-diff__side">
    <p class="u-diff__label">Before</p>
    <p class="u-diff__text">
      Three-bedroom brick bungalow with
      <del class="u-diff__del"><span class="u-sr">Removed: </span>a shared driveway</del>.
    </p>
  </div>
  <div class="u-diff__side">
    <p class="u-diff__label">After</p>
    <p class="u-diff__text">
      Three-bedroom brick bungalow with
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>a private two-car masonry garage</ins>.
    </p>
  </div>
</div>`,
      ],
    ],
  },

  activity: {
    stage: "measure",
    cases: () => [
      [
        "default",
        "Timeline",
        "Read the listing history in reverse chronological order.",
        `<ol class="u-activity">
  <li>
    <strong>Disclosure uploaded</strong>
    <p>Rowan Ashgrove added the seller disclosure for The Northfield Brick Bungalow.</p>
    <small>Today, 9:00 AM</small>
  </li>
  <li>
    <strong>Counter offer received</strong>
    <p>$638,000 against a $645,000 list price.</p>
    <small>Yesterday, 4:15 PM</small>
  </li>
  <li>
    <strong>Showing completed</strong>
    <p>Buyer agent Elena Vance toured with two clients.</p>
    <small>Oct 28, 11:30 AM</small>
  </li>
</ol>`,
      ],
      [
        "compact",
        "Compact timeline",
        "The compact variant keeps the same sequence with less detail.",
        `<ol class="u-activity u-activity--compact">
  <li><strong>Disclosure uploaded</strong><small>Today, 9:00 AM</small></li>
  <li><strong>Counter offer received</strong><small>Yesterday, 4:15 PM</small></li>
  <li><strong>Showing completed</strong><small>Oct 28, 11:30 AM</small></li>
</ol>`,
      ],
      [
        "tasks",
        "Task list",
        "A short task list pairs each next step with its status.",
        `<ul class="u-task-list">
  <li>
    <div>
      <strong>Review the seller disclosure</strong>
      <p class="u-hint">Needed before the counter offer is answered</p>
    </div>
    <span class="u-tag u-tag--ok">Done</span>
  </li>
  <li>
    <div>
      <strong>Order the inspection report</strong>
      <p class="u-hint">Closing is set for November 25</p>
    </div>
    <span class="u-tag u-tag--warn">Needed</span>
  </li>
</ul>`,
      ],
    ],
  },

  identity: {
    stage: "measure",
    cases: (canonicalHtml) => [
      [
        "default",
        "Initials avatar",
        "An initials avatar keeps a profile compact when no portrait is available.",
        canonicalHtml,
      ],
      [
        "long-label",
        "Long title",
        "A long name and role wrap beside a fixed-size avatar.",
        `<div class="u-identity">
  <span class="u-avatar" aria-hidden="true">RA</span>
  <div>
    <strong>Rowan Ashgrove, Designated Managing Broker</strong>
    <p class="u-hint">Draftline Realty · Example brokerage · Northfield office</p>
  </div>
</div>`,
      ],
    ],
  },

  // --- B14: table, matrix, charts ---
  table: {
    stage: "wide",
    cases: (canonicalHtml) => [
      [
        "default",
        "Scroll region",
        "A single populated table scrolls horizontally when its columns exceed the available width.",
        canonicalHtml.match(/<div\b[^>]*class="u-table[\s\S]*?<\/table>\s*<\/div>/)?.[0] || canonicalHtml,
      ],
      [
        "sortable",
        "Sortable & sticky column",
        "Sort by broker or active files; the first column stays visible during horizontal scrolling.",
        `<div class="u-table u-table--sticky-col" tabindex="0" role="region" aria-label="Brokerage roster">
  <table data-u-sortable>
    <thead>
      <tr>
        <th scope="col" data-u-sort aria-sort="ascending">Broker</th>
        <th scope="col">Office</th>
        <th scope="col" class="u-table__num" data-u-sort="number">Active files</th>
        <th scope="col" class="u-table__num" data-u-sort="number">Escrow due</th>
        <th scope="col">License status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Elena Vance</th>
        <td>Canal District</td>
        <td class="u-table__num">14</td>
        <td class="u-table__num" data-u-value="0">$0.00<span class="u-sr">, none</span></td>
        <td><span class="u-status" data-u-status="ok" aria-hidden="true"></span> Active</td>
      </tr>
      <tr>
        <th scope="row">Imogen Tallowby</th>
        <td>Northfield</td>
        <td class="u-table__num">22</td>
        <td class="u-table__num" data-u-value="1250">$1,250.00</td>
        <td><span class="u-status" data-u-status="ok" aria-hidden="true"></span> Active</td>
      </tr>
      <tr>
        <th scope="row">Marcus Thorne</th>
        <td>Lincoln Square</td>
        <td class="u-table__num">5</td>
        <td class="u-table__num" data-u-state="unknown"><span aria-hidden="true">—</span><span class="u-sr">Unknown</span></td>
        <td><span class="u-status" data-u-status="warn" aria-hidden="true"></span> Renewal pending</td>
      </tr>
    </tbody>
  </table>
</div>`,
      ],
      [
        "stack",
        "Stacked on narrow",
        "Below 40rem of container width, each record becomes labeled rows.",
        `<div class="u-table u-table--stack" tabindex="0" role="region" aria-label="Sponsored brokers">
  <table role="table">
    <thead role="rowgroup">
      <tr role="row">
        <th role="columnheader" scope="col">Broker</th>
        <th role="columnheader" scope="col">Territory</th>
        <th role="columnheader" scope="col" class="u-table__num">Open deals</th>
        <th role="columnheader" scope="col">Status</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <tr role="row">
        <th role="rowheader" scope="row">Imogen Tallowby</th>
        <td role="cell" data-u-label="Territory">North Shore</td>
        <td role="cell" data-u-label="Open deals" class="u-table__num">22</td>
        <td role="cell" data-u-label="Status"><span class="u-status" data-u-status="ok" aria-hidden="true"></span> Active</td>
      </tr>
      <tr role="row">
        <th role="rowheader" scope="row">Marcus Thorne</th>
        <td role="cell" data-u-label="Territory">Lincoln Square</td>
        <td role="cell" data-u-label="Open deals" class="u-table__num">5</td>
        <td role="cell" data-u-label="Status"><span class="u-status" data-u-status="warn" aria-hidden="true"></span> Renewal pending</td>
      </tr>
    </tbody>
  </table>
</div>`,
      ],
      [
        "status-rows",
        "No matches",
        "Keep the column headers when a filter returns no records.",
        `<div class="u-table" tabindex="0" role="region" aria-label="Empty filter results">
    <table>
      <thead>
        <tr>
          <th scope="col">Listing</th>
          <th scope="col">Price</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="empty">
          <td colspan="3">No listings match these filters.</td>
        </tr>
      </tbody>
    </table>
  </div>`,
      ],
      [
        "error",
        "Request failed",
        "A failed load keeps the headers. Your app supplies retry handling.",
        `<div class="u-table" tabindex="0" role="region" aria-label="Failed query">
    <table>
      <thead>
        <tr>
          <th scope="col">Listing</th>
          <th scope="col">Price</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="error">
          <td colspan="3">
            The listing ledger could not be loaded. Nothing was changed.
          </td>
        </tr>
      </tbody>
    </table>
  </div>`,
      ],
    ],
  },

  matrix: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Three listings",
        "Compare price and floor area across three homes; each row states which direction is preferred.",
        `<div class="u-stack">
  <div
    class="u-table u-matrix u-table--sticky-col u-table--sticky-head"
    role="region"
    tabindex="0"
    aria-label="North Shore listings compared"
  >
    <table>
      <caption class="u-sr">
        North Shore listings compared
      </caption>
      <thead>
        <tr>
          <th scope="col">Attribute</th>
          <th scope="col">1842 Ridgewood Lane</th>
          <th scope="col">914 West Fulton Market</th>
          <th scope="col">4722 North Hermitage</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row" data-u-better="lower">
            Price, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="640000">$640,000</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="640000"
              data-u-max="890000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="71.91" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="765000">$765,000</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="765000"
              data-u-max="890000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="85.96" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="890000">$890,000</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="890000"
              data-u-max="890000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="higher">
            Living area, sq ft<span class="u-matrix__note">higher is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="2180">2,180</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="2180"
              data-u-max="3400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="64.12" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="2100">2,100</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="2100"
              data-u-max="3400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="61.76" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="3400">3,400</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="3400"
              data-u-max="3400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="lower">
            Days on market<span class="u-matrix__note">lower is better</span>
          </th>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="12">12</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="12"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="29.27" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="41">41</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="41"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
          <td data-u-state="unknown">Unknown</td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="u-hint">
    Each row shares one zero-based scale; Best is named in words beside the winning cell.
  </p>
</div>`,
      ],
      [
        "two-homes",
        "Two-column pair",
        "Compare annual property taxes for two finalists on a shared zero-based scale.",
        `<div class="u-stack">
  <div
    class="u-table u-matrix u-table--sticky-col"
    role="region"
    tabindex="0"
    aria-label="Two finalists compared"
  >
    <table>
      <caption class="u-sr">
        Two finalists compared
      </caption>
      <thead>
        <tr>
          <th scope="col">Attribute</th>
          <th scope="col">The Northfield Brick Bungalow</th>
          <th scope="col">The Charcoal &amp; Brick Rowhouse</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row" data-u-better="lower">
            Annual taxes, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="11420">$11,420</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="11420"
              data-u-max="14800"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="77.16" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="14800">$14,800</span><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="14800"
              data-u-max="14800"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>`,
      ],
    ],
  },

  charts: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Bar chart & table",
        "Inspect monthly figures in the bars or open the exact data table.",
        `<figure class="u-stack">
  <svg
    class="u-bar-chart"
    role="img"
    aria-label="Monthly commission revenue, thousands of dollars: Jan Revenue 40; Feb Revenue 75; Mar Revenue 55; Apr Revenue 90; May Revenue 60; Jun Revenue 50"
    data-u-domain="0 90"
    data-u-range="18 156"
  >
    <svg viewBox="0 0 320 180">
      <path class="u-bar-chart__axis" d="M8 156H312"></path>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="40" data-u-label="Revenue: Jan" x="15.6" y="94.67" width="35.47" height="61.33"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="75" data-u-label="Revenue: Feb" x="66.27" y="41" width="35.47" height="115"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="55" data-u-label="Revenue: Mar" x="116.93" y="71.67" width="35.47" height="84.33"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="90" data-u-label="Revenue: Apr" x="167.6" y="18" width="35.47" height="138"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="60" data-u-label="Revenue: May" x="218.27" y="64" width="35.47" height="92"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="50" data-u-label="Revenue: Jun" x="268.93" y="79.33" width="35.47" height="76.67"></rect>
    </svg>
    <text class="u-bar-chart__label" x="10.42%" y="86.67%">Jan</text>
    <text class="u-bar-chart__label" x="26.25%" y="86.67%" data-u-min="16">Feb</text>
    <text class="u-bar-chart__label" x="42.08%" y="86.67%">Mar</text>
    <text class="u-bar-chart__label" x="57.92%" y="86.67%" data-u-min="16">Apr</text>
    <text class="u-bar-chart__label" x="73.75%" y="86.67%" data-u-min="16">May</text>
    <text class="u-bar-chart__label" x="89.58%" y="86.67%">Jun</text>
    <text class="u-bar-chart__value" x="10.42%" y="52.59%" data-u-states="40">40</text>
    <text class="u-bar-chart__value" x="26.25%" y="22.78%" data-u-states="75">75</text>
    <text class="u-bar-chart__value" x="42.08%" y="39.82%" data-u-states="55">55</text>
    <text class="u-bar-chart__value" x="57.92%" y="10%" data-u-states="90">90</text>
    <text class="u-bar-chart__value" x="73.75%" y="35.56%" data-u-states="60">60</text>
    <text class="u-bar-chart__value" x="89.58%" y="44.07%" data-u-states="50">50</text>
  </svg>
  <details class="u-chart__data">
    <summary>Data table</summary>
    <div class="u-table" role="region" tabindex="0" aria-label="Monthly commission revenue, thousands of dollars">
      <table>
        <caption class="u-sr">Monthly commission revenue, thousands of dollars</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col" class="u-table__num">Revenue ($k)</th>
          </tr>
        </thead>
        <tbody>
          <tr><th scope="row">Jan</th><td class="u-table__num">40</td></tr>
          <tr><th scope="row">Feb</th><td class="u-table__num">75</td></tr>
          <tr><th scope="row">Mar</th><td class="u-table__num">55</td></tr>
          <tr><th scope="row">Apr</th><td class="u-table__num">90</td></tr>
          <tr><th scope="row">May</th><td class="u-table__num">60</td></tr>
          <tr><th scope="row">Jun</th><td class="u-table__num">50</td></tr>
        </tbody>
      </table>
    </div>
  </details>
  <figcaption class="u-hint">Commission revenue by month, thousands of dollars. Bars start at zero.</figcaption>
</figure>`,
      ],
      [
        "stacked-bar",
        "Stacked bar",
        "Compare quarterly totals and their active, pending and closed portions.",
        `<figure class="u-stack">
  <svg
    class="u-bar-chart u-bar-chart--stacked"
    role="img"
    aria-label="Listings by quarter: Q1 Active 12, Pending 5, Closed 8; Q2 Active 15, Pending 7, Closed 9; Q3 Active 11, Pending 6, Closed 12; Q4 Active 18, Pending 9, Closed 10"
    data-u-domain="0 37"
    data-u-range="18 156"
    data-u-stack=""
  >
    <svg viewBox="0 0 320 180">
      <path class="u-bar-chart__axis" d="M8 156H312"></path>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="12" data-u-label="Active: Q1" x="19.4" y="111.24" width="53.2" height="44.76"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="15" data-u-label="Active: Q2" x="95.4" y="100.05" width="53.2" height="55.95"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="11" data-u-label="Active: Q3" x="171.4" y="114.97" width="53.2" height="41.03"></rect>
      <rect class="u-bar-chart__bar" data-u-series="1" data-u-value="18" data-u-label="Active: Q4" x="247.4" y="88.86" width="53.2" height="67.14"></rect>
      <rect class="u-bar-chart__bar" data-u-series="2" data-u-value="5" data-u-label="Pending: Q1" x="19.4" y="92.59" width="53.2" height="18.65"></rect>
      <rect class="u-bar-chart__bar" data-u-series="2" data-u-value="7" data-u-label="Pending: Q2" x="95.4" y="73.95" width="53.2" height="26.11"></rect>
      <rect class="u-bar-chart__bar" data-u-series="2" data-u-value="6" data-u-label="Pending: Q3" x="171.4" y="92.59" width="53.2" height="22.38"></rect>
      <rect class="u-bar-chart__bar" data-u-series="2" data-u-value="9" data-u-label="Pending: Q4" x="247.4" y="55.3" width="53.2" height="33.57"></rect>
      <rect class="u-bar-chart__bar" data-u-series="3" data-u-value="8" data-u-label="Closed: Q1" x="19.4" y="62.76" width="53.2" height="29.84"></rect>
      <rect class="u-bar-chart__bar" data-u-series="3" data-u-value="9" data-u-label="Closed: Q2" x="95.4" y="40.38" width="53.2" height="33.57"></rect>
      <rect class="u-bar-chart__bar" data-u-series="3" data-u-value="12" data-u-label="Closed: Q3" x="171.4" y="47.84" width="53.2" height="44.76"></rect>
      <rect class="u-bar-chart__bar" data-u-series="3" data-u-value="10" data-u-label="Closed: Q4" x="247.4" y="18" width="53.2" height="37.3"></rect>
    </svg>
    <text class="u-bar-chart__label" x="14.37%" y="86.67%">Q1</text>
    <text class="u-bar-chart__label" x="38.13%" y="86.67%">Q2</text>
    <text class="u-bar-chart__label" x="61.88%" y="86.67%">Q3</text>
    <text class="u-bar-chart__label" x="85.63%" y="86.67%">Q4</text>
    <text class="u-bar-chart__value" x="14.37%" y="34.87%" data-u-states="25">25</text>
    <text class="u-bar-chart__value" x="38.13%" y="22.43%" data-u-states="31">31</text>
    <text class="u-bar-chart__value" x="61.88%" y="26.58%" data-u-states="29">29</text>
    <text class="u-bar-chart__value" x="85.63%" y="10%" data-u-states="37">37</text>
  </svg>
  <ul class="u-legend">
    <li><span class="u-legend__swatch" data-u-series="1"></span>Active</li>
    <li><span class="u-legend__swatch" data-u-series="2"></span>Pending</li>
    <li><span class="u-legend__swatch" data-u-series="3"></span>Closed</li>
  </ul>
  <figcaption class="u-hint">Listings by quarter, stacked by status. Each stack is labeled with its total.</figcaption>
</figure>`,
      ],
      [
        "sparkline",
        "Sparkline",
        "A compact trend shows the first, last, lowest and highest values.",
        `<figure class="u-stack">
  <p class="u-meta">52 views in week 11, up from 10 in week 1</p>
  <svg
    class="u-sparkline"
    role="img"
    aria-label="Weekly views: Week 1 Views 10; Week 2 Views 18; Week 3 Views 14; Week 4 Views 28; Week 5 Views 24; Week 6 Views 44; Week 7 Views 34; Week 8 Views 48; Week 9 Views 40; Week 10 Views 46; Week 11 Views 52"
    data-u-domain="10 52"
    data-u-range="22 46"
  >
    <svg viewBox="0 0 240 56">
      <path class="u-sparkline__line" data-u-series="1" d="M20 46L40 41.43L60 43.71L80 35.71L100 38L120 26.57L140 32.29L160 24.29L180 28.86L200 25.43L220 22"></path>
      <circle class="u-sparkline__point" data-u-series="1" data-u-value="10" data-u-label="Views: Week 1" cx="20" cy="46" r="3"></circle>
      <circle class="u-sparkline__point" data-u-series="1" data-u-value="52" data-u-label="Views: Week 11" cx="220" cy="22" r="3"></circle>
    </svg>
    <text class="u-sparkline__value" x="8.33%" y="82.14%" data-u-states="10">Low 10</text>
    <text class="u-sparkline__value" x="91.67%" y="39.29%" data-u-states="52">High 52</text>
  </svg>
  <figcaption class="u-hint">Weekly views for The Northfield Brick Bungalow. First, last, highest and lowest points are labeled.</figcaption>
</figure>`,
      ],
    ],
  },

  // --- B15: carousel, gallery, viewer ---
  carousel: {
    stage: "wide",
    cases: (canonicalHtml) => [
      [
        "default",
        "Interactive track",
        "Move through the listing illustrations with the controls, keyboard or swipe.",
        canonicalHtml.replace(/ data-u-viewer="[^"]*"/, ""),
      ],
      [
        "strip",
        "Card photo strip",
        "Scroll a plain image strip without scripted controls.",
        `<figure class="u-carousel" aria-label="Exterior photos of The Northfield Brick Bungalow">
  <img src="media/bungalow/exterior-front-960.jpg" alt="Blueprint elevation of the brick bungalow's front porch and bay window" width="960" height="720" />
  <img src="media/bungalow/exterior-rear-yard-960.jpg" alt="Blueprint of the rear yard with back steps and detached garage" width="960" height="720" loading="lazy" />
  <figcaption>Swipe or scroll sideways for rear yard</figcaption>
</figure>`,
      ],
    ],
  },

  gallery: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Hero grid",
        "Open a photo in the viewer. The layout becomes a hero grid when the gallery has at least 45rem of room.",
        `<div class="u-gallery" data-u-viewer="gallery-hero-viewer" role="group" aria-label="Photos of The Northfield Brick Bungalow">
  <div class="u-gallery__photos">
    <figure>
      <a class="u-gallery__open" href="media/bungalow/exterior-front-960.jpg"><img src="media/bungalow/exterior-front-960.jpg" alt="Blueprint elevation of the brick bungalow's front porch and bay window" width="960" height="720" fetchpriority="high" /></a>
      <figcaption>Front exterior</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="media/bungalow/living-1-960.jpg"><img src="media/bungalow/living-1-960.jpg" alt="Blueprint of the living room facing the street bay window" width="960" height="720" loading="lazy" /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="media/bungalow/backyard-patio-960.jpg"><img src="media/bungalow/backyard-patio-960.jpg" alt="Blueprint of the rear patio with outdoor dining seating" width="960" height="720" loading="lazy" /></a>
      <figcaption>Patio</figcaption>
    </figure>
  </div>
</div>
<dialog id="gallery-hero-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button type="button" data-u-dialog-close class="u-icon-button u-icon-button--overlay u-viewer__close" aria-label="Close photos">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
    <button type="button" class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev" aria-label="Previous photo" hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
    <img src="media/bungalow/exterior-front-960.jpg" alt="Blueprint elevation of the brick bungalow's front porch and bay window" width="960" height="720" />
    <button type="button" class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next" aria-label="Next photo" hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
    </button>
    <div class="u-viewer__caption">Front exterior</div>
  </div>
</dialog>`,
      ],
      [
        "rooms",
        "Grouped by room",
        "Jump between room groups; each image links to its full-size file.",
        `<div class="u-gallery u-gallery--rooms" id="gallery-rooms">
  <nav aria-label="Rooms">
    <ul class="u-gallery__rooms">
      <li><a href="#room-exterior">Exterior <span class="u-gallery__count">2</span></a></li>
      <li><a href="#room-living">Living room <span class="u-gallery__count">1</span></a></li>
    </ul>
  </nav>
  <div class="u-gallery__group" id="room-exterior" role="group" aria-labelledby="room-exterior-name">
    <h3 class="u-gallery__heading">
      <span id="room-exterior-name">Exterior</span> <span class="u-gallery__count">2 photos</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="media/bungalow/exterior-front-960.jpg"><img src="media/bungalow/exterior-front-960.jpg" alt="Blueprint elevation of the brick bungalow's front porch and bay window" width="960" height="720" loading="lazy" /></a>
        <figcaption>Front exterior</figcaption>
      </figure>
      <figure>
        <a class="u-gallery__open" href="media/bungalow/exterior-rear-yard-960.jpg"><img src="media/bungalow/exterior-rear-yard-960.jpg" alt="Blueprint of the rear yard with back steps and detached garage" width="960" height="720" loading="lazy" /></a>
        <figcaption>Rear yard</figcaption>
      </figure>
    </div>
  </div>
  <div class="u-gallery__group" id="room-living" role="group" aria-labelledby="room-living-name">
    <h3 class="u-gallery__heading">
      <span id="room-living-name">Living room</span> <span class="u-gallery__count">1 photo</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="media/bungalow/living-1-960.jpg"><img src="media/bungalow/living-1-960.jpg" alt="Blueprint of the living room facing the street bay window" width="960" height="720" loading="lazy" /></a>
        <figcaption>Living room</figcaption>
      </figure>
    </div>
  </div>
</div>`,
      ],
    ],
  },

  viewer: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Lightbox modal",
        "Open an image, move between frames and close with Escape to return to its link.",
        `<div class="u-gallery" data-u-viewer="photo-viewer" role="group" aria-label="Photos of The Northfield Brick Bungalow">
  <div class="u-gallery__photos">
    <figure>
      <a class="u-gallery__open" href="media/bungalow/living-1-960.jpg"><img src="media/bungalow/living-1-960.jpg" alt="Blueprint of the living room facing the street bay window" width="960" height="720" /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="media/bungalow/kitchen-1-960.jpg"><img src="media/bungalow/kitchen-1-960.jpg" alt="Blueprint of the kitchen with island and pantry wall" width="960" height="720" loading="lazy" /></a>
      <figcaption>Kitchen</figcaption>
    </figure>
  </div>
</div>
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button type="button" data-u-dialog-close class="u-icon-button u-icon-button--overlay u-viewer__close" aria-label="Close photos">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
    <button type="button" class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev" aria-label="Previous photo" hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
    </button>
    <img src="media/bungalow/living-1-960.jpg" alt="Blueprint of the living room facing the street bay window" width="960" height="720" />
    <button type="button" class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next" aria-label="Next photo" hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
    </button>
    <div class="u-viewer__caption">Living room</div>
  </div>
</dialog>`,
      ],
      [
        "direct-open",
        "Button trigger",
        "Open a single illustration directly from a button.",
        `<div class="u-actions">
  <button type="button" class="u-button u-button--quiet" data-u-dialog-open="elevation-viewer" hidden>Inspect front elevation</button>
  <noscript><a href="media/bungalow/exterior-front-960.jpg">View the front elevation illustration</a></noscript>
</div>
<dialog id="elevation-viewer" class="u-viewer" aria-label="Front elevation">
  <div class="u-viewer__content">
    <button type="button" data-u-dialog-close class="u-icon-button u-icon-button--overlay u-viewer__close" aria-label="Close elevation">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
    <img src="media/bungalow/exterior-front-960.jpg" alt="Blueprint elevation of the brick bungalow's front porch and bay window" width="960" height="720" />
    <div class="u-viewer__caption">Front elevation · 1842 Ridgewood Lane</div>
  </div>
</dialog>`,
      ],
    ],
  },

  // --- B16: hotspots, tour, panorama ---
  hotspots: {
    stage: "wide",
    cases: (canonicalHtml) => {
      const media =
        canonicalHtml.match(/<div class="u-hotspots__media">[\s\S]*?<\/div>/)?.[0] ??
        `<div class="u-hotspots__media"><img src="media/bungalow/floor-plan.svg" alt="Floor plan of The Northfield Brick Bungalow" width="800" height="600" /></div>`;
      return [
        [
          "default",
          "Five-room plan",
          "Open numbered room details; the list remains available below the plan.",
          canonicalHtml,
        ],
        [
          "two-points",
          "Inspection notes",
          "Two sample notes reuse the kitchen and bedroom positions from the room plan.",
          `<figure class="u-hotspots" data-u-hotspots aria-labelledby="plan-inspection-caption">
  ${media}
  <ol class="u-hotspots__list">
    <li class="u-hotspots__item" data-u-x="54" data-u-y="47">
      <span class="u-hotspots__label">Kitchen</span>
      <span class="u-hotspots__detail">Check the worktop and cabinet measurements on site</span>
    </li>
    <li class="u-hotspots__item" data-u-x="61" data-u-y="79">
      <span class="u-hotspots__label">Rear bedroom</span>
      <span class="u-hotspots__detail">Confirm the window and doorway measurements on site</span>
    </li>
  </ol>
  <figcaption id="plan-inspection-caption" class="u-hint">Example inspection notes. Floor plan is not to scale.</figcaption>
</figure>`,
        ],
      ];
    },
  },

  tour: {
    stage: "wide",
    cases: () => [
      [
        "default",
        "Local walkthrough",
        "Start the local walkthrough to load its frame, or open it on its own page. No external tour service is contacted.",
        `<figure class="u-tour">
  <div class="u-tour__frame">
    <img class="u-tour__poster" src="gallery/img/modern_interior.jpg" alt="" width="800" height="446" />
    <a
      class="u-tour__load"
      href="gallery/img/sample_tour.html"
      data-u-tour="gallery/img/sample_tour.html"
      data-u-tour-title="Walkthrough of The Northfield Brick Bungalow"
    >
      <span class="u-tour__label"
        ><span class="u-tour__play" aria-hidden="true"
          ><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg></span
        >Start the walkthrough</span
      >
    </a>
  </div>
  <figcaption class="u-tour__note">
    The walkthrough loads only when you start it.
    <a href="gallery/img/sample_tour.html">Open it on its own page</a>.
  </figcaption>
</figure>`,
      ],
    ],
  },

  panorama: {
    stage: "wide",
    cases: (canonicalHtml) => [
      [
        "default",
        "Single room",
        "Drag or use arrow keys to look around. Home resets the view; a scrollable image is the fallback.",
        `<figure class="u-panorama" aria-label="Look around the Kitchen">
  <figure class="u-panorama__room" id="look-kitchen-only">
    <div class="u-panorama__strip" role="region" aria-label="Kitchen panorama; scroll horizontally" tabindex="0">
      <img src="media/bungalow/pano-kitchen-2048.webp" alt="Seamless 360-degree equirectangular architectural blueprint panorama of the renovated kitchen" width="2048" height="1024" />
    </div>
    <figcaption>Kitchen · 1842 Ridgewood Lane</figcaption>
  </figure>
  <figcaption class="u-hint">Drag to look around or use the arrow keys; Home resets the view.</figcaption>
</figure>`,
      ],
      [
        "multi-room",
        "Room navigation",
        "Jump between three rooms. Each has the same panorama controls and scrollable fallback.",
        canonicalHtml,
      ],
    ],
  },
};

export function hasComponentDemo(id) {
  return Object.hasOwn(DEMO_SPECS, id);
}

export function componentCases(id, canonicalHtml = "") {
  const spec = DEMO_SPECS[id];
  if (!spec) throw new Error(`No component demo spec for ${id}`);
  const list = spec.cases(canonicalHtml.trim());
  const map = new Map();
  for (const [key, label, note, html] of list) {
    if (map.has(key)) throw new Error(`Duplicate demo case for ${id}: ${key}`);
    const appNote =
      ["button", "field", "select"].includes(id) && /<form\b/.test(html)
        ? "<!-- Your app handles submission with uniform:submit and waitUntil. The docs simulate that operation; this markup does not send a request. -->\n"
        : "";
    const integrationNote = ["search", "combobox"].includes(id)
      ? "<!-- Your app handles this form's submit event and supplies results; this example provides the input controls. -->\n"
      : ["navbar", "navigation", "breadcrumbs", "pagination"].includes(id)
        ? "<!-- Replace sample link destinations with your site routes. Narrow variants depend on the host container width. -->\n"
        : "";
    map.set(key, { key, label, note, html: appNote + integrationNote + html.trim() });
  }
  return map;
}

const stripScripts = (html) => html.replace(/<script\b[\s\S]*?<\/script>/gi, "").trim();

const toastScript = readFileSync(new URL("../site/toast-example.js", import.meta.url), "utf8");

export function renderComponentDemo(id, title, canonicalHtml, rewrite) {
  const spec = DEMO_SPECS[id];
  const cases = [...componentCases(id, canonicalHtml).values()];
  const initial = cases[0];
  const stageClass = `dp-demo-stage dp-demo-stage--${spec.stage || "measure"}`;
  return `<div class="s-example dp-card-demo" data-component-demo="${esc(id)}">
  <div class="dp-card-toolbar" data-u-density="compact">
    <fieldset class="u-segmented dp-card-control u-overflow" hidden><legend class="u-sr">${esc(title)} example</legend>
    <div class="u-segmented__track u-overflow__content">${cases.map(({ key, label }, i) => `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="${esc(id)}-demo-state" value="${esc(key)}"${i === 0 ? " checked" : ""} /><span class="u-segmented__label">${esc(label)}</span></label>`).join("")}</div>
    </fieldset>
  </div>
  <div class="${stageClass}" id="${esc(id)}-demo-preview" data-demo-case="${esc(initial.key)}">${rewrite(stripScripts(initial.html))}</div>
  <div class="dp-card-caption"><p id="${esc(id)}-demo-caption" role="status">${esc(initial.note)}</p></div>
  <div class="s-source"><details class="s-source__details"><summary>HTML</summary><div class="s-code u-code-block u-code-block--joined"><pre tabindex="0" aria-label="${esc(title)} HTML"><code id="${esc(id)}-demo-code">${esc(initial.html)}</code></pre></div></details><button type="button" class="s-copy s-source__copy" data-copy data-copy-from="${esc(id)}-demo-code" aria-label="Copy ${esc(title.toLowerCase())} HTML" title="Copy ${esc(title.toLowerCase())} HTML" hidden></button></div>
  ${id === "toast" ? `<div class="s-source"><details class="s-source__details"><summary>toast-example.js</summary><div class="s-code u-code-block u-code-block--joined"><pre tabindex="0" aria-label="Toast example JavaScript"><code id="toast-demo-js">${esc(toastScript)}</code></pre></div></details><button type="button" class="s-copy s-source__copy" data-copy data-copy-from="toast-demo-js" aria-label="Copy toast JavaScript" title="Copy toast JavaScript" hidden></button></div>` : ""}
  ${spec.anchor ? `<span id="${esc(spec.anchor)}" class="u-sr">Example destination.</span>` : ""}
  ${cases.map(({ key, note, html }) => `<template data-demo-preview="${esc(key)}" data-note="${esc(note)}">${rewrite(stripScripts(html))}</template><template data-demo-source="${esc(key)}">${esc(html)}</template>`).join("\n")}
  </div>`;
}
