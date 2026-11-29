import { readFileSync } from "node:fs";

// Inline a shared drawing so currentColor follows the host theme. References are build-owned, never user input.
export function exampleMarkup(root, source) {
  return readFileSync(`${root}/${source}`, "utf8")
    .replace(/<!--asset:(media\/[\w/-]+\.svg)-->/g, (_, path) =>
      readFileSync(`${root}/site/${path}`, "utf8")
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/ id="[^"]*"/g, "")
        .replace(
          "<svg ",
          '<svg role="img" aria-label="Architectural floor plan of a three-bedroom bungalow" ',
        ),
    )
    .replace(/[ \t]+$/gm, "");
}
