# Data table (table)

> Display comparable records with column and row semantics.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- populated
- loading
- empty
- error
- filtered-empty

## Requirements

- Use headers with scope and a named keyboard-reachable scroll region.
- Optional collection controller supplies title search, status filtering and title sorting. Pagination remains application-owned.

## Customization

- Columns
- Cell content
- Row actions

## Dependencies

- design.css

## Limitations

- Pagination, column resizing and virtualization are not included; sorting and filtering by title need the optional collection controller.
- Large record sets should be paged by the application before they reach the table.

## Classes

- `u-table`
- `u-tag`
- `u-tag--ok`

## Markup

```html
<div class="u-table" tabindex="0" role="region" aria-label="Example registry">
  <table>
    <thead>
      <tr>
        <th scope="col">Name</th>
        <th scope="col">Role</th>
        <th scope="col">Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Jordan Rivera</td>
        <td>Example role</td>
        <td><span class="u-tag u-tag--ok">Active</span></td>
      </tr>
      <tr>
        <td>Sam Lee</td>
        <td>Example role</td>
        <td><span class="u-tag">Pending</span></td>
      </tr>
    </tbody>
  </table>
</div>
```
