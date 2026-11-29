// One authored card per case. The docs stage and exported HTML use those same specimens.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const CARD_CASES = [
  ["default", "Default", "One listing, one primary link and an independent save control."],
  ["selected", "Selected", "An outline and a visible label identify the selected listing."],
  ["saved", "Saved", "The save control is pressed. Persistence belongs to your application."],
  ["unavailable", "Unavailable", "Off-market listings remain readable and linked."],
  ["loading", "Loading", "A busy region keeps its place until listing details are ready."],
  ["image-failed", "Photo failed", "A readable fallback preserves the media area."],
  ["long-content", "Long content", "The full title wraps while the price and facts remain visible."],
  ["horizontal", "Horizontal", "Photo and details sit side by side when the container has room."],
];

export function cardCases(markup) {
  const first = markup.match(/<article\b[\s\S]*?<\/article>/)?.[0];
  if (!first) throw new Error("Card example needs a default article");
  const cases = new Map([["default", first]]);
  for (const [, key, body] of markup.matchAll(/<template data-card-case="([^"]+)">([\s\S]*?)<\/template>/g)) {
    if (cases.has(key)) throw new Error(`Duplicate card example: ${key}`);
    cases.set(key, body.trim());
  }
  for (const [key] of CARD_CASES) if (!cases.has(key)) throw new Error(`Missing card example: ${key}`);
  if (cases.size !== CARD_CASES.length) throw new Error("Unknown card example");
  return cases;
}

export function renderCardDemo(markup, rewrite) {
  const cases = cardCases(markup);
  const initial = cases.get("default");
  return `<div class="s-example dp-card-demo" data-card-demo>
  <div class="dp-card-toolbar" data-u-density="compact">
    <fieldset class="u-segmented dp-card-control u-overflow" hidden><legend class="u-sr">Card example</legend>
    <div class="u-segmented__track u-overflow__content">${CARD_CASES.map(([key, label]) => `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="card-demo-state" value="${key}"${key === "default" ? " checked" : ""} /><span class="u-segmented__label">${label}</span></label>`).join("")}</div>
    </fieldset>
  </div>
  <div class="dp-card-stage" id="card-demo-preview">${rewrite(initial)}</div>
  <div class="dp-card-caption"><p id="card-demo-caption" role="status">${esc(CARD_CASES[0][2])}</p></div>
  <div class="s-source"><details class="s-source__details"><summary>HTML</summary><div class="s-code u-code-block u-code-block--joined"><pre tabindex="0" aria-label="Card HTML"><code id="card-demo-code">${esc(initial)}</code></pre></div></details><button type="button" class="s-copy s-source__copy" data-copy data-copy-from="card-demo-code" aria-label="Copy card HTML" title="Copy card HTML" hidden></button></div>
  <span id="card-listing-destination" class="u-sr">Example listing destination.</span>
  ${CARD_CASES.map(([key, , note]) => `<template data-card-preview="${key}" data-note="${esc(note)}">${rewrite(cases.get(key))}</template><template data-card-source="${key}">${esc(cases.get(key))}</template>`).join("\n")}
  </div>`;
}
