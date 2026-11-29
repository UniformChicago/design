# Person or firm (identity)

> Summarize a person or organization and their relationship.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You show who a person or organization is and how they relate to this deal or page.

## Use instead

- `card` when the thing shown is a property, not a person.
- `facts` when you list details about a record, not who it is.
- `status` when you only need a small label such as Verified.

## Where it lives

The listing agent, the buyer on an offer, the lender or the title company on a transaction.

## What it balances

- A name and photo are friendly, but the relationship is what matters.
- Photos may be missing or fail, so the name has to stand alone.
- Names can be very long.

## Used inside

`property-detail`, `searchable-collection`, `status-dashboard`

## When not to use it

- To prove identity: the kit shows what it is given and verifies nothing.
- For a list of many people: use a table.
- For a bare label such as a role: use status.

## States

- known
- pending
- long-content

## Requirements

- Use placeholder identity data in fixtures.
- Show role and relationship explicitly.

## Customization

- Name
- Relationship
- Avatar initials
- Avatar size (--u-avatar-size, default 40px; shares the standard smooth corners)

## Dependencies

- design.css

## Limitations

- Shows only the data it is given; it does not verify a person or organization or fetch photos.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-identity`
- `u-avatar`
- `u-hint`

## Example markup

Read `dist/catalog/identity.markup.html` from the same installed kit, or request `get_component` with `{ id: "identity", detail: "full" }`. Load the example only when implementing this entry.
