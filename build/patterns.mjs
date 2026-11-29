import { readFileSync } from "node:fs";
import { propertyPages } from "./property-pages.mjs";

export const routes = [
  { id: "map-list", file: "map.html", title: "Map and list", script: "map-preview.js" },
  {
    id: "property-detail",
    file: "property-detail.html",
    title: "Property detail",
    script: "listing-map.js",
  },
  { id: "multi-step-intake", file: "index.html", title: "Multi-step intake", script: null },
  { id: "status-dashboard", file: "dashboard.html", title: "Status dashboard", script: null },
  {
    id: "searchable-collection",
    file: "workspace.html",
    title: "Searchable collection",
    script: null,
  },
  { id: "component-states", file: "states.html", title: "Component states", script: null },
  {
    id: "calculator",
    file: "calculator.html",
    title: "Financial calculator",
    script: "calculator-preview.js",
  },
];
export const examplePath = (route) => `playground/examples/${route.id}.html`;
export const previewPath = (route) => `playground/previews/${route.id}.html`;

export function renderPatterns(root) {
  const shell = readFileSync(`${root}/patterns/shell.html`, "utf8");
  let sampleProp = null;
  return routes.map((route) => {
    let body;
    if (route.id === "property-detail") {
      if (!sampleProp) sampleProp = propertyPages(root, "https://design.uniformrealestate.com")[0];
      body = sampleProp.body;
    } else {
      body = readFileSync(`${root}/patterns/${route.id}.html`, "utf8");
    }
    const nav =
      routes
        .map(
          (item) =>
            `<a href="${item.file}"${item.id === route.id ? ' aria-current="page"' : ""}>${item.title}</a>`,
        )
        .join("\n") +
      '<span class="u-eyebrow">Resources</span><a href="../">Components</a><a href="../agent/">Agents</a><a href="../playground/">Playground</a>';
    return {
      ...route,
      body,
      // Reference patterns are part of the docs site, which uses the Uniform brand theme.
      html: shell
        .replace(/<html lang="en"/, '<html lang="en" data-u-brand="uniform"')
        .replace(
          '<link rel="stylesheet" href="../dist/design.css" />',
          '<link rel="stylesheet" href="../dist/design.css" /><link rel="stylesheet" href="../dist/uniform.css" />',
        )
        .replaceAll("{{title}}", route.title)
        .replace(
          "<!--pattern-head-->",
          route.id === "map-list" || route.id === "property-detail"
            ? '<link rel="stylesheet" href="../dist/maplibre-gl.css" /><link rel="stylesheet" href="../dist/map.css" />'
            : "",
        )
        .replace(
          "connect-src 'none'",
          route.id === "map-list" || route.id === "property-detail"
            ? "connect-src 'self' https://tiles.openfreemap.org; worker-src 'self'"
            : "connect-src 'none'",
        )
        .replace(
          "img-src 'self'",
          route.id === "map-list" || route.id === "property-detail"
            ? "img-src 'self' blob: https://tiles.openfreemap.org"
            : "img-src 'self'",
        )
        // The intake form's no-JavaScript path submits natively to a same-origin page.
        .replace(
          "form-action 'none'",
          route.id === "multi-step-intake" ? "form-action 'self'" : "form-action 'none'",
        )
        .replaceAll("<!--pattern-nav-->", nav)
        .replace("<!--pattern-body-->", body)
        .replace(
          "<!--pattern-scripts-->",
          route.script
            ? `${route.id === "map-list" || route.id === "property-detail" ? '<script src="../dist/map-list.js"></script><script src="../dist/maplibre.js"></script>' : ""}<script type="module" src="${route.script}"></script>`
            : "",
        ),
    };
  });
}
