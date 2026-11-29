import { routes, previewPath } from "./patterns.mjs";
import { propertyPages } from "./property-pages.mjs";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const STARTER_BASICS = ["layout", "home"];

const descriptions = {
  "map-list": ["Property search, gallery & shortlist", "property"],
  "property-detail": ["Photos, facts, plan & neighborhood", "property"],
  "multi-step-intake": ["Validation, review & saved drafts", "forms"],
  "status-dashboard": ["Metrics, tasks & activity", "progress"],
  "searchable-collection": ["Search, people, records & costs", "tables"],
  "component-states": ["Forms, dialogs & recovery states", "forms"],
  calculator: ["Dynamic financial breakdown", "property"],
};

export function starterFiles(root) {
  const dir = join(root, "starter");
  if (!existsSync(dir)) return [];
  const walk = (d) =>
    readdirSync(d)
      .filter(
        (name) =>
          !["node_modules", "dist", ".astro", ".data", ".git", ".DS_Store", "package-lock.json"].includes(
            name,
          ) && join(d, name) !== join(dir, "public/uniform"),
      )
      .flatMap((name) => {
        const full = join(d, name);
        return statSync(full).isDirectory() ? walk(full) : [full];
      });
  return walk(dir).map((full) => {
    const rel = relative(dir, full).split("\\").join("/");
    return {
      rel,
      full,
      data: readFileSync(full),
    };
  });
}

export function validateStarter(root) {
  const errors = [];
  const starterDir = join(root, "starter");
  if (!existsSync(starterDir)) {
    return { pass: false, errors: ["starter/ directory does not exist"] };
  }

  for (const f of ["package.json", "astro.config.mjs", "tsconfig.json", "README.md"]) {
    if (!existsSync(join(starterDir, f))) errors.push(`starter/${f} is missing`);
  }

  if (!existsSync(join(starterDir, "src/layouts/Layout.astro"))) {
    errors.push("starter/src/layouts/Layout.astro is missing");
  }

  if (!existsSync(join(starterDir, "src/pages/index.astro"))) {
    errors.push("starter/src/pages/index.astro is missing");
  }

  return {
    pass: errors.length === 0,
    errors,
  };
}

export function workflowStarters(root) {
  return routes.map((route) => ({
    id: route.id,
    name: route.title,
    title:
      readFileSync(`${root}/patterns/${route.id}.html`, "utf8").match(/<h1[^>]*>([^<]+)/)?.[1] ?? route.title,
    description: descriptions[route.id][0],
    section: descriptions[route.id][1],
    live: `/${previewPath(route)}`,
    markup: readFileSync(`${root}/patterns/${route.id}.html`, "utf8"),
  }));
}
export function livePreview(route) {
  const head = route.html
    .match(/<head>([\s\S]*?)<\/head>/)[1]
    .replaceAll("../dist/", "../../dist/")
    .replace('<script src="theme.js"></script>', "")
    .replace('src="workflow.js"', 'src="../../workflows/workflow.js"');
  const scripts = route.script
    ? `${route.id === "map-list" || route.id === "property-detail" ? '<script src="../../dist/map-list.js"></script><script src="../../dist/maplibre.js"></script>' : ""}<script type="module" src="../../workflows/${route.script}"></script>`
    : "";
  const body = route.body
    .replaceAll("../gallery/img/", "../../gallery/img/")
    .replaceAll("../media/", "../../media/")
    .replaceAll('href="property-', 'href="../property-');
  return `<!doctype html><html lang="en"><head>${head}<link rel="stylesheet" href="../../gallery/preview.css" /><script src="../../workflows/theme.js"></script></head><body class="u-root p-live"><div class="u-app"><main class="u-workspace" aria-label="Live preview">${body}</main></div>${scripts}</body></html>`;
}
