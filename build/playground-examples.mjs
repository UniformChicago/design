// Publish the maintained examples under the Playground. workflows/ remains a private build fixture;
// it is never copied as a second public site. The pattern registry owns every public starter route.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, cpSync } from "node:fs";
import { join, dirname, posix } from "node:path";
import { examplePath, previewPath } from "./patterns.mjs";

const files = (dir, prefix = "") =>
  readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = posix.join(prefix, entry.name);
    return entry.isDirectory() ? files(dir, path) : [path];
  });
export function publishPlaygroundExamples({ out, routes, siteUrl }) {
  const legacy = new Map(
    routes.flatMap((route) => [
      [`workflows/${route.file}`, examplePath(route)],
      [`workflows/previews/${route.file}`, previewPath(route)],
    ]),
  );
  for (const file of files(join(out, "workflows"))) {
    if (/^property-[\w-]+\.html$/.test(file)) legacy.set(`workflows/${file}`, `playground/examples/${file}`);
    else if (!file.endsWith(".html")) legacy.set(`workflows/${file}`, `playground/runtime/${file}`);
  }
  const mapPath = (pathname) =>
    /^\/workflows\/?$/.test(pathname)
      ? examplePath(routes.find((route) => route.id === "multi-step-intake"))
      : legacy.get(pathname.replace(/^\//, ""));
  const origin = new URL(siteUrl).origin;
  const ref = (value, before, after) => {
    if (!value || value.startsWith("#") || /^(?:data:|blob:|mailto:|tel:|javascript:)/i.test(value))
      return value;
    const url = new URL(value.replaceAll("&amp;", "&"), `${origin}/${before}`);
    if (url.origin !== origin) return value;
    const mapped = mapPath(url.pathname);
    if (!mapped && before === after) return value;
    const path = mapped || url.pathname.slice(1);
    const suffix = url.search + url.hash;
    if (/^https?:\/\//.test(value)) return `${origin}/${path}${suffix}`;
    if (value.startsWith("/")) return `/${path}${suffix}`;
    const relative = posix.relative(posix.dirname(after), path) || "./";
    const slash =
      url.pathname.endsWith("/") && !relative.endsWith("/") && !/\.[a-z0-9]+$/i.test(relative) ? "/" : "";
    return relative + slash + suffix;
  };
  const html = (source, before, after) => {
    let next = source
      .replace(/(\s)(href|src|action|poster|content)="([^"<>]*)"/g, (all, space, key, value) => {
        if (key === "content" && !value.startsWith(siteUrl)) return all;
        const next = ref(value, before, after);
        return next === value ? all : `${space}${key}="${next.replaceAll("&", "&amp;")}"`;
      })
      .replace(
        /\bsrcset="([^"<>]*)"/g,
        (_, value) =>
          `srcset="${value
            .split(",")
            .map((item) => {
              const [url, ...descriptor] = item.trim().split(/\s+/);
              return [ref(url, before, after), ...descriptor].join(" ");
            })
            .join(", ")}"`,
      );
    for (const [oldPath, newPath] of legacy)
      next = next.replaceAll(`${siteUrl}/${oldPath}`, `${siteUrl}/${newPath}`);
    return next.replace(/(<a\s[^>]*?href=")([^"<>]+)(")/g, (all, start, value, end) => {
      if (value.startsWith("#")) return all;
      const url = new URL(value.replaceAll("&amp;", "&"), `${origin}/${after}`);
      if (url.origin !== origin) return all;
      const match = url.pathname.match(/^\/playground\/examples\/([\w-]+)\.html$/);
      if (!match) return all;
      const state = match[1].startsWith("property-") ? `map-list/${match[1]}` : match[1];
      return `${start}/playground/#${state}${end}`;
    });
  };
  const htmlFiles = [];
  for (const [before, after] of legacy) {
    mkdirSync(dirname(join(out, after)), { recursive: true });
    if (!after.endsWith(".html")) {
      if (/\.m?js$/.test(after)) {
        const source = readFileSync(join(out, before), "utf8").replace(
          /(["'])(\.\.?\/[^"']+)\1/g,
          (_, quote, value) => `${quote}${ref(value, before, after)}${quote}`,
        );
        writeFileSync(join(out, after), source);
      } else cpSync(join(out, before), join(out, after));
      continue;
    }
    let source = html(readFileSync(join(out, before), "utf8"), before, after);
    if (after.startsWith("playground/previews/")) {
      source = source.replace(/<a\s[^>]*>/g, (tag) => {
        if (/\starget=/.test(tag)) return tag;
        if (/\sdata-u-selection-open(?:\s|=|>)/.test(tag) || /\shref="[^"#]+\.html(?:[?#][^"]*)?"/.test(tag))
          return tag.replace("<a ", '<a target="_top" ');
        return tag;
      });
    }
    if (after.startsWith("playground/examples/")) {
      const route =
        routes.find((item) => `workflows/${item.file}` === before) ||
        routes.find((item) => item.id === "map-list");
      // Full examples have one site header and one return link, not a second example browser.
      source = source
        .replace(/<aside class="u-app__nav"[\s\S]*?<\/aside>/, "")
        .replace('class="u-app u-workbench s-pattern-layout"', 'class="u-panel s-example-page"')
        .replace(
          /(<main id="main" class="u-workspace">)/,
          `$1<p class="s-example-back"><a href="../#${route.id}">Back to Playground</a><span class="u-meta">${route.title}</span></p>`,
        );
    }
    if (/playground\/examples\/property-[\w-]+\.html$/.test(after)) {
      const preview = after.replace("/examples/", "/previews/");
      const head = source.match(/<head>[\s\S]*?<\/head>/)[0];
      const content = source
        .match(/<article class="u-listing"[\s\S]*<\/article>/)[0]
        .replace(/<a class="u-button u-button--quiet u-listing__back"[\s\S]*?<\/a>/, "");
      const scripts = [
        ...source.slice(source.indexOf("<body")).matchAll(/<script[^>]*src="[^"]+"[^>]*><\/script>/g),
      ]
        .map(([tag]) => tag)
        .filter((tag) => !/shell\.js|docs-search\.js/.test(tag))
        .join("\n");
      mkdirSync(dirname(join(out, preview)), { recursive: true });
      writeFileSync(
        join(out, preview),
        `<!doctype html><html lang="en" data-u-brand="uniform">${head}<body class="u-root"><main class="s-property-preview">${content}</main>${scripts}</body></html>`,
      );
      htmlFiles.push(preview);
    }
    writeFileSync(join(out, after), source);
    htmlFiles.push(after);
  }
  rmSync(join(out, "workflows"), { recursive: true });
  for (const file of files(out)) {
    if (
      file.startsWith("dist/") ||
      file.startsWith("playground/examples/") ||
      file.startsWith("playground/previews/") ||
      file.startsWith("playground/runtime/")
    )
      continue;
    if (file.endsWith(".html"))
      writeFileSync(join(out, file), html(readFileSync(join(out, file), "utf8"), file, file));
    else if (/\.m?js$/.test(file)) {
      const source = readFileSync(join(out, file), "utf8").replace(
        /(["'])(workflows\/[^"']+)\1/g,
        (_, quote, value) => `${quote}/${mapPath(value) || value}${quote}`,
      );
      writeFileSync(join(out, file), source);
    }
  }
  return { htmlFiles, runtimeDir: join(out, "playground/runtime") };
}
