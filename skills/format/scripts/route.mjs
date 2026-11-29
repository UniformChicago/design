#!/usr/bin/env node
// Resolve explicit Format commands; this helper never edits a project or invokes a model.
import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const registry = JSON.parse(readFileSync(new URL("../commands.json", import.meta.url), "utf8"));

export function route(args) {
  const [input = "", ...rest] = args;
  if (input === "--list") return { commands: registry.commands };
  const general = ["", "/format", "$format", "format"];
  let command = input;
  let target = rest;
  if (general.includes(input)) {
    command = rest[0] ?? "";
    target = rest.slice(1);
    if (!registry.commands.some((entry) => entry.name === command)) {
      return { command: "auto", target: rest.join(" "), reference: "SKILL.md", effect: "infer-from-request" };
    }
  } else {
    command = input.replace(/^(?:\/format:|\$format:|format:)/, "");
  }
  const entry = registry.commands.find((item) => item.name === command);
  if (!entry) throw new Error(`Unknown Format command: ${command}. Use --list.`);
  return { ...entry, target: target.join(" ") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(route(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
