#!/usr/bin/env node
// Runs the MCP server on this process's standard streams, with the current directory as the workspace root.
//   node mcp/stdio.mjs
// `npx @uniformchicago/design mcp` does the same through the package's command line.
import { runMcpServer } from "./server.mjs";

await runMcpServer({
  stdin: process.stdin,
  stdout: process.stdout,
  stderr: process.stderr,
  root: process.cwd(),
});
