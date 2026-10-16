# Searchable collection (searchable-collection)

> Combine search and status filters; announce result count; Clear restores all records and focuses search.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Components

- `table`
- `field`
- `select`
- `empty`
- `identity`
- `activity`
- `property`
- `facts`

## States

- populated
- filtered
- filtered-empty

## Requirements

- Combine search and status filters; announce result count; Clear restores all records and focuses search.
- Replace fixture copy and persistence with application-owned data and policy.
- Keep data-u-collection hooks and row headers for the optional controller. Remount after replacing the collection DOM.

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css
- widgets.css
- behaviors/core.js
- behaviors/collection.js
- UniformInteractions.mount(document)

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
- `u-hint`
- `u-toolbar`
- `u-field`
- `u-select`
- `u-button`
- `u-button--quiet`
- `u-table`
- `u-sort`
- `u-tag--ok`
- `u-table__detail`
- `u-sr`
- `u-tag--warn`
- `u-empty`
- `u-columns`
- `u-task-list`
- `u-identity`
- `u-avatar`
- `u-eyebrow`
- `u-property__facts`
- `u-activity`
- `u-facts`
- `u-dialog`
- `u-facts--stacked`
- `u-actions`

## Markup

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · workspace</span>
    <h1 class="u-page-title">Document collection<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Find records, review their status and inspect supporting details.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel" data-u-collection>
    <h2 class="u-section-heading">Documents</h2>
    <p class="u-hint">Illustrative records; no files are attached or requests sent.</p>
    <div class="u-toolbar">
      <div class="u-field">
        <label for="document-search">Find a document</label
        ><input
          type="search"
          enterkeyhint="search"
          spellcheck="false"
          id="document-search"
          data-u-search
          placeholder="Search titles"
        />
      </div>
      <div class="u-field">
        <label for="document-status">Status</label
        ><span class="u-select"
          ><select id="document-status" data-u-filter>
            <option value="all">All statuses</option>
            <option value="ready">Ready</option>
            <option value="review">Needs review</option>
            <option value="requested">Requested</option>
          </select></span
        >
      </div>
      <button class="u-button u-button--quiet" id="clear-filters" data-u-clear type="button">
        Clear filters
      </button>
    </div>
    <p class="u-hint" id="document-count" data-u-count role="status">3 documents</p>
    <div class="u-table" data-u-results tabindex="0" role="region" aria-label="Sample documents">
      <table>
        <thead>
          <tr>
            <th scope="col" aria-sort="none">
              <button type="button" class="u-sort" data-u-sort>
                Document <span aria-hidden="true">↕</span>
              </button>
            </th>
            <th scope="col">Category</th>
            <th scope="col">Status</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          <tr data-u-row data-u-state="ready">
            <th scope="row">
              <span data-document-title>Education certificate</span>
              <p class="u-hint">Sample PDF record • No file attached</p>
            </th>
            <td>
              Education
              <p class="u-hint">Pre-license requirement</p>
            </td>
            <td><span class="u-tag u-tag--ok">Ready</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-0"
                title="
                File information"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v6m0-10v1" /></svg
                ><span class="u-sr"> File information: Education certificate </span>
              </button>
            </td>
          </tr>
          <tr data-u-row data-u-state="review">
            <th scope="row">
              <span data-document-title>Application checklist</span>
              <p class="u-hint">Sample internal form</p>
            </th>
            <td>
              Application
              <p class="u-hint">State documentation</p>
            </td>
            <td><span class="u-tag u-tag--warn">Needs review</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-1"
                title="
                Review items"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4 6 2 2 4-4m-6 9 2 2 4-4m3-4h7m-7 7h7m-7 6h7" /></svg
                ><span class="u-sr"> Review items: Application checklist </span>
              </button>
            </td>
          </tr>
          <tr data-u-row data-u-state="requested">
            <th scope="row">
              <span data-document-title>Firm confirmation</span>
              <p class="u-hint">Sample request • Awaiting signature</p>
            </th>
            <td>
              Sponsorship
              <p class="u-hint">Brokerage verification</p>
            </td>
            <td><span class="u-tag">Requested</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-2"
                title="
                Request information"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8Z" />
                  <path d="M7 10h10m-10 4h6" /></svg
                ><span class="u-sr"> Request information: Firm confirmation </span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div id="document-empty" data-u-empty class="u-empty" hidden>
      <h3 class="u-section-heading">No matching documents</h3>
      <p>Try a different title or clear the status filter.</p>
    </div>
  </section>
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">People &amp; firms</h2>
        <ul class="u-task-list">
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">A</span>
              <div>
                <strong>Example agent</strong>
                <p class="u-hint">Primary contact · Invitation accepted</p>
              </div>
            </div>
            <span class="u-tag">Member</span>
          </li>
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">F</span>
              <div>
                <strong>Sample firm</strong>
                <p class="u-hint">Organization · Relationship pending</p>
              </div>
            </div>
            <span class="u-tag">Pending</span>
          </li>
        </ul>
      </section>
      <section class="u-panel">
        <span class="u-eyebrow">Property summary</span>
        <h2 class="u-section-heading">Example property</h2>
        <p class="u-hint">Address not supplied</p>
        <dl class="u-property__facts">
          <div>
            <dt>Property type</dt>
            <dd>Residential</dd>
          </div>
          <div>
            <dt>Bedrooms</dt>
            <dd>3</dd>
          </div>
          <div>
            <dt>Bathrooms</dt>
            <dd>2</dd>
          </div>
          <div>
            <dt>Area</dt>
            <dd>Not provided</dd>
          </div>
        </dl>
        <p class="u-hint">Illustrative property details · Not a listing</p>
      </section>
    </div>
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">Recent activity</h2>
        <ol class="u-activity">
          <li>
            <strong>Document added</strong>
            <p>Education certificate</p>
            <small>Sample event · Today</small>
          </li>
          <li>
            <strong>Review started</strong>
            <p>Application checklist</p>
            <small>Sample event · Yesterday</small>
          </li>
          <li>
            <strong>Workspace created</strong>
            <p>Example workspace</p>
            <small>Sample event · Earlier</small>
          </li>
        </ol>
      </section>
      <section class="u-panel">
        <h2 class="u-section-heading">Cost summary</h2>
        <p class="u-hint">Illustrative amounts, not actual fees.</p>
        <dl class="u-facts">
          <dt>Sample service</dt>
          <dd>$120.00</dd>
          <dt>Sample processing</dt>
          <dd>$30.00</dd>
          <dt>Estimated total</dt>
          <dd><strong>$150.00</strong></dd>
        </dl>
      </section>
    </div>
  </div>
</div>

<dialog id="document-details-0" class="u-dialog" aria-labelledby="document-details-0-title">
  <h2 id="document-details-0-title" class="u-section-heading">File information — Education certificate</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Format</dt>
    <dd>PDF</dd>
    <dt>Version</dt>
    <dd>1</dd>
    <dt>Attachment</dt>
    <dd>Not supplied</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-1" class="u-dialog" aria-labelledby="document-details-1-title">
  <h2 id="document-details-1-title" class="u-section-heading">Review items — Application checklist</h2>
  <ul class="u-hint">
    <li>Confirm the document category.</li>
    <li>Check that every required item is complete.</li>
  </ul>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-2" class="u-dialog" aria-labelledby="document-details-2-title">
  <h2 id="document-details-2-title" class="u-section-heading">Request information — Firm confirmation</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Contact</dt>
    <dd>Sample firm</dd>
    <dt>Next update</dt>
    <dd>Written confirmation</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
```
