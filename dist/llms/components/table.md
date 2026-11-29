# Data table (table)

> Display comparable records with column and row semantics, and fit them to a narrow screen by one of two documented choices.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People compare many records of the same kind by column and sort them.

## Use instead

- `matrix` when the cells are a grid of yes, no or levels across options.
- `card` when each record is a tile with a photo that people scan.
- `stats` when you show only a few headline numbers.
- `facts` when the details belong to one record.

## Where it lives

Comparable sales, a pipeline of offers, a rent roll, the agent's own listings.

## What it balances

- Columns compare well, but a phone is narrow, so each table picks scroll or stack.
- Sorting helps, but it reorders only the rows in the page.
- A missing value must say why, not leave a blank.

## Contains

`button`, `status`

## Used inside

`calculator`, `property-detail`, `searchable-collection`

## When not to use it

- For one record: use facts.
- For layout: use layout classes, not a table.
- For thousands of rows: paging and selection are not included.

## States

- populated
- loading
- empty
- error
- partial
- offline
- filtered-empty
- sorted
- long-content
- stacked

## Requirements

- Use headers with scope. Wrap the table in .u-table with role="region", an aria-label and tabindex="0": the wrapper scrolls sideways, so a keyboard must be able to reach it.
- Choose how a narrow screen is served, per table. Scroll (the default): the wrapper scrolls and shows a shadow on the edge that has more; add u-table--sticky-col to keep the first column in view and u-table--sticky-head to keep the header in view (the wrapper then scrolls vertically inside --u-table-max-block). Stack: add u-table--stack and write each cell's column header text in data-u-label; below 40rem of the table's own width every row becomes a block of labeled lines, and the header row stays for assistive technology. Give a stacked table role="table", "rowgroup", "row", "columnheader", "rowheader" and "cell" on its elements, because some browsers drop table semantics when rows are laid out as blocks.
- Number columns carry u-table__num on the th and the tds: tabular figures, aligned at the end, on one line. An empty value is marked data-u-state="unknown", "not-applicable" or "withheld" and says which in words (UniformFormat.put writes the words and returns the kind to set).
- Rows that stand in for data are a tr.u-table__status with a data-u-state of loading, empty, error, partial or offline and a td across all columns holding the words; a loading table also sets aria-busy="true" and puts the message in a role="status" element. Use u-table__skeleton for a placeholder bar.
- Sorting: add data-u-sortable to the table and data-u-sort to each sortable th, then call UniformInteractions.mount(); the script wraps the header text in a u-sort button, sets aria-sort on the pressed header and reorders the first tbody (by data-u-value, else the cell text; unknown values last). Without the script the headers are plain text and the rows keep the order they were written in; to sort without scripts, render the sorted rows on the server and mark the header aria-sort. A u-sort link or button you write yourself gets the same arrow from aria-sort.
- A table on a raised panel (.u-panel) takes that surface for its edge shadows; on any other surface set --u-table-surface.

## Customization

- Columns
- Cell content
- Row actions
- --u-table-surface
- --u-table-max-block
- Narrow screen: scroll or u-table--stack
- u-table--sticky-col
- u-table--sticky-head
- u-table__num

## Dependencies

- design.css
- behaviors/core.js (only for sorting)
- behaviors/table.js (only for sorting)

## Limitations

- Pagination, column resizing, row selection and virtualization are not included; large record sets should be paged by the application before they reach the table.
- Sorting orders the rows already in the page; it does not announce the new order, so name the sort in your own status text if people need it. Title search and status filtering come from the separate collection controller.
- The stack breakpoint is 40rem of the table's own width and is not configurable without overriding the container query.
- Edge shadows are not drawn in forced-colors mode; the scroll region keeps its focus ring and its scrollbar there.

## Classes

- `u-stack`
- `u-table`
- `u-table--sticky-col`
- `u-table__num`
- `u-sr`
- `u-status`
- `u-table--stack`
- `u-table__status`
- `u-table__skeleton`
- `u-button`
- `u-button--quiet`

## Markup

```html
<div class="u-stack">
  <div
    class="u-table u-table--sticky-col"
    tabindex="0"
    role="region"
    aria-label="Example registry, scrolls sideways"
  >
    <table data-u-sortable>
      <thead>
        <tr>
          <th scope="col" data-u-sort aria-sort="ascending">Name</th>
          <th scope="col">Role</th>
          <th scope="col" class="u-table__num" data-u-sort>Open files</th>
          <th scope="col" class="u-table__num" data-u-sort>Balance</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Alex Morgan</th>
          <td>Example role</td>
          <td class="u-table__num">27</td>
          <td class="u-table__num" data-u-value="0">$0.00<span class="u-sr">, none</span></td>
          <td><span class="u-status" data-u-status="success" aria-hidden="true"></span> Active</td>
        </tr>
        <tr>
          <th scope="row">Jordan Rivera</th>
          <td>Example role</td>
          <td class="u-table__num">12</td>
          <td class="u-table__num" data-u-value="1250">$1,250.00</td>
          <td><span class="u-status" data-u-status="success" aria-hidden="true"></span> Active</td>
        </tr>
        <tr>
          <th scope="row">Sam Lee</th>
          <td>Example role</td>
          <td class="u-table__num">3</td>
          <td class="u-table__num" data-u-state="unknown">
            <span aria-hidden="true">—</span><span class="u-sr">Unknown</span>
          </td>
          <td><span class="u-status" data-u-status="warning" aria-hidden="true"></span> Pending</td>
        </tr>
      </tbody>
    </table>
  </div>
  <div
    class="u-table u-table--stack"
    tabindex="0"
    role="region"
    aria-label="Example registry, stacks when narrow"
  >
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Name</th>
          <th role="columnheader" scope="col">Role</th>
          <th role="columnheader" scope="col" class="u-table__num">Open files</th>
          <th role="columnheader" scope="col">Status</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        <tr role="row">
          <th role="rowheader" scope="row">Jordan Rivera</th>
          <td role="cell" data-u-label="Role">Example role</td>
          <td role="cell" data-u-label="Open files" class="u-table__num">12</td>
          <td role="cell" data-u-label="Status">
            <span class="u-status" data-u-status="success" aria-hidden="true"></span> Active
          </td>
        </tr>
        <tr role="row">
          <th role="rowheader" scope="row">Sam Lee</th>
          <td role="cell" data-u-label="Role">Example role</td>
          <td role="cell" data-u-label="Open files" class="u-table__num">3</td>
          <td role="cell" data-u-label="Status">
            <span class="u-status" data-u-status="warning" aria-hidden="true"></span> Pending
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Loading example">
    <table aria-busy="true">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="loading">
          <td colspan="2">
            <div role="status">Loading the registry</div>
            <span class="u-table__skeleton" aria-hidden="true"></span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Empty example">
    <table>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="empty">
          <td colspan="2">No records match these filters.</td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Error example">
    <table>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="error">
          <td colspan="2">
            The registry could not be loaded. Nothing was changed.
            <button type="button" class="u-button u-button--quiet">Try again</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```
