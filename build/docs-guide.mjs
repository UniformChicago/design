// Guidance for the generated reference pages (/docs/<id>/), keyed by catalog id.
// - section: the docs-home section the entry belongs to. Its use-when, use-instead and keywords are
//   reused, so the home page and the reference page never disagree.
// - useWhen / useInstead / keywords: given here when the entry has no section of its own, or when it
//   differs from the section's (an entry may override the section).
// - sub: sidebar sub-group, for a component whose section does not place it.
// - example: the docs-home example file (Draftline data) to show instead of the catalog's own source.
// - live: for a pattern, the built page that shows it whole.
// The build throws when an entry has no guidance (see build/docs-pages.mjs).
export const GUIDE = {
  // Foundations
  atmosphere: {
    useWhen: "a hero or landing section wants a quiet animated backdrop",
    useInstead: "a plain surface when the page must stay still or load nothing extra",
    keywords: "background, contour, canvas, animation, hero backdrop, decorative",
  },
  base: {
    useWhen: "you put u-root on the body so text, links and focus follow the brand",
    useInstead: "your own element rules only for things the kit does not style",
    keywords: "root, body, defaults, links, focus, cursor, u-root",
  },
  "brand-dot": {
    section: "typography",
    useWhen: "a title or wordmark ends in the brand dot",
    useInstead: "a typed period never; the dot is always drawn",
    keywords: "dot, period, brand dot, circle, title punctuation",
  },
  glass: {
    section: "theme",
    useWhen: "a bar, sheet or section sits over content and may blur it",
    useInstead: "a solid surface when the page must not depend on backdrop blur",
    keywords: "glass, blur, frosted, translucent, backdrop, sticky bar",
  },
  layout: {
    section: "spacing",
    useWhen: "you arrange blocks in stacks, clusters, grids or sidebars",
    useInstead: "your own grid rules only when no layout primitive fits",
    keywords: "stack, cluster, grid, columns, sidebar, switcher, center, actions row, layout",
  },
  reset: {
    useWhen: "you need box sizing and reduced motion to behave inside u-root",
    useInstead: "nothing; it loads with the kit",
    keywords: "reset, box sizing, hidden, reduced motion",
  },
  "site-shell": {
    useWhen: "you build a documentation-style site with a sticky header",
    useInstead: "the application shell pattern for a signed-in app",
    keywords: "header, page width, shell, documentation site, sticky header",
  },
  theme: {
    section: "theme",
    useWhen: "a color must follow the brand, mode and contrast level",
    useInstead: "your own variables only for values the kit has no role for",
  },
  type: {
    section: "type",
    useWhen: "you set headings, lede, eyebrow, hints or code",
    useInstead: "your own font rules only for display faces the kit does not ship",
  },
  utilities: {
    useWhen: "you need a flow of spaced children or screen-reader-only text",
    useInstead: "a component class when one already names the job",
    keywords: "utility, sr-only, visually hidden, flow, spacing helper",
  },
  // Components that share a section but need their own words
  card: {
    section: "property",
    useWhen: "you show one record, or a listing with its photo, price and status, on a surface",
    useInstead: "facts when the record is already open and needs no card",
  },
  icon: {
    section: "assets",
    sub: "Display",
    useWhen: "a label or control wants a glyph in the current text color",
    useInstead: "text alone when the word is clear without a picture",
    keywords: "icon, glyph, sprite, lucide, symbol, bed, bath, pin",
  },
  review: {
    sub: "Display",
    useWhen: "an AI agent did work for someone and they approve, edit or reject it",
    useInstead: "a dialog when there is no work to compare",
    keywords: "agent, ai, approve, reject, review, changes, diff, human in the loop",
  },
  switch: {
    section: "choices",
    useWhen: "a setting takes effect the moment it is flipped",
    useInstead: "a checkbox when the choice is saved with a form",
  },
  segmented: {
    section: "choices",
    useWhen: "people pick one of two to five views or modes",
    useInstead: "tabs when each choice shows a different panel",
  },
  combobox: {
    section: "search",
    useWhen: "people type an area or address and pick a suggestion",
    useInstead: "a select when the list is short and fixed",
  },
  matrix: {
    section: "tables",
    useWhen: "two to four records are compared on shared attributes",
    useInstead: "a table when there is one list of records to sort",
  },
  stats: {
    section: "charts",
    useWhen: "a few headline numbers need their change and period",
    useInstead: "a chart when the shape over time matters",
  },
  tooltip: {
    section: "popover",
    useWhen: "a control needs a few words of description on hover and focus",
    useInstead: "visible text when people need the information to act",
  },
  viewer: {
    section: "gallery",
    useWhen: "photos should open one at a time, full screen",
    useInstead: "a gallery alone when there is no full-screen view",
  },
  table: {
    section: "tables",
    useWhen: "records are compared by column and may need sorting",
    useInstead: "a card list when each record is read on its own",
  },
  choice: { section: "choices" },
  date: { section: "dates" },
  navbar: { section: "header-nav" },
  // Patterns
  "application-shell": {
    sub: "Patterns",
    useWhen: "you lay out a signed-in app with navigation and a workspace",
    useInstead: "the site shell for a documentation-style site",
    keywords: "app layout, sidebar navigation, workspace, dashboard frame, mobile menu",
    live: "workflows/index.html",
  },
  calculator: {
    useWhen: "people estimate a monthly payment and see every assumption",
    useInstead: "a stated rate when you cannot show the assumptions",
    keywords: "mortgage, payment, loan, down payment, rate, term, estimate",
  },
  "component-states": {
    useWhen: "you check how components look when empty, loading, failed or done",
    useInstead: "the component's own page for one state",
    keywords: "states, empty, error, loading, success, fixtures",
  },
  "map-list": {
    section: "maps",
    useWhen: "results sit on a map and in a list that stay in step",
    useInstead: "a list alone when location does not matter",
  },
  "map-preview": {
    section: "maps",
    useWhen: "one property location is shown read-only",
    useInstead: "map and list when people browse many results",
    keywords: "single location, embed, read only map, address pin",
    live: "workflows/map.html",
  },
  "multi-step-intake": {
    useWhen: "a long form is split into steps with validation and Back",
    useInstead: "a single form when it fits one screen",
    keywords: "wizard, steps, intake, offer form, stepper, save progress",
  },
  "property-detail": {
    section: "maps",
    useWhen: "one home gets its own page with photos, facts and actions",
    useInstead: "a card when the home is one of many",
    keywords: "listing page, detail page, home, photos, plan, actions",
    live: "workflows/map.html",
  },
  "searchable-collection": {
    useWhen: "people search and filter a list of records and see the count",
    useInstead: "a table when the records need no filtering",
    keywords: "search, filter, status filter, result count, clear, records",
  },
  "status-dashboard": {
    useWhen: "task counts and progress sit together on one page",
    useInstead: "a single progress bar for one task",
    keywords: "dashboard, tasks, counts, progress, overview, deadlines",
  },
};
