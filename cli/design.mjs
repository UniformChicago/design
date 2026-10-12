#!/usr/bin/env node
// Entry point for `npx @uniformchicago/design <command>`. Node built-ins only.
import { main, processIo } from "./main.mjs";

const [major] = process.versions.node.split(".").map(Number);
if (major < 24) {
  process.stderr.write(`This command needs Node 24 or newer; this is Node ${process.versions.node}.\n`);
  process.exit(2);
}
process.exitCode = await main(process.argv.slice(2), processIo());
