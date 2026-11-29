// The command dispatcher. main(argv, io) returns the exit code: 0 success, 1 findings or a failed check,
// 2 a usage error (unknown command or flag, missing argument, unreadable input).
import { parseArgs } from "node:util";
import { pkg, ROOT } from "./kit.mjs";
import { UsageError } from "./theme.mjs";

const BIN = () => `npx ${pkg().name}`;

const COMMANDS = {
  init: {
    summary: "Start a themed page, or add the kit to an existing project",
    usage:
      "init [dir] [--html | --existing] [--local | --cdn] [--theme <link|state|brand.json>] [--map] [--assets <folder>] [--force]",
    options: {
      html: { type: "boolean" },
      existing: { type: "boolean" },
      local: { type: "boolean" },
      cdn: { type: "boolean" },
      theme: { type: "string" },
      map: { type: "boolean" },
      assets: { type: "string" },
      force: { type: "boolean" },
      astro: { type: "boolean" },
    },
    load: async () => (await import("./init.mjs")).init,
  },
  add: {
    summary: "Print a component's or pattern's markup and what it needs",
    usage: "add <id> [--write <file>] [--cdn] [--json] [--force]   |   add --list",
    options: {
      list: { type: "boolean" },
      write: { type: "string" },
      cdn: { type: "boolean" },
      json: { type: "boolean" },
      force: { type: "boolean" },
    },
    load: async () => (await import("./add.mjs")).add,
  },
  theme: {
    summary: "Make a brand theme with the theme function and print its report",
    usage:
      "theme <name> --primary <#hex> [--secondary <#hex>] [--tertiary <#hex>] [--neutral <#hex>] [--material frosted|glass|solid] [--out <file.css>] [--tokens <file.json>] [--brand <file.json>] [--json] [--force]\n" +
      "         theme [name] --from <share link | share state | brand.json>",
    options: {
      primary: { type: "string" },
      secondary: { type: "string" },
      tertiary: { type: "string" },
      neutral: { type: "string" },
      material: { type: "string" },
      out: { type: "string" },
      tokens: { type: "string" },
      brand: { type: "string" },
      from: { type: "string" },
      // Recognize the retired option only to give an actionable migration message.
      "from-image": { type: "string" },
      json: { type: "boolean" },
      force: { type: "boolean" },
    },
    load: async () => (await import("./theme.mjs")).theme,
  },
  doctor: {
    summary: "Scan a project for old names, unknown classes, missing files and map setup",
    usage: "doctor [paths…] [--json] [--ignore <glob>]…",
    options: { json: { type: "boolean" }, ignore: { type: "string", multiple: true } },
    load: async () => (await import("./doctor.mjs")).doctor,
  },
  lint: {
    summary: "Run the design lint on files or folders",
    usage: "lint [files or folders…]",
    options: {},
    load: async () => (await import("./lint.mjs")).lint,
  },
  migrate: {
    summary: "Rewrite pre-1.0 names (dry run by default; --write applies)",
    usage: "migrate [paths…] [--write] [--check] [--ignore <glob>]…",
    options: {
      write: { type: "boolean" },
      check: { type: "boolean" },
      ignore: { type: "string", multiple: true },
    },
    load: async () => (await import("./migrate.mjs")).migrate,
  },
  mcp: {
    summary: "Run the kit's MCP server on standard input and output",
    usage: "mcp",
    options: {},
    load: async () => async (_args, io) => {
      let server;
      try {
        server = await import("../mcp/server.mjs");
      } catch (error) {
        if (error?.code !== "ERR_MODULE_NOT_FOUND" || !String(error.message).includes("server.mjs"))
          throw error;
        io.err("The MCP server is not in this build.");
        return 2;
      }
      await server.runMcpServer({ stdin: io.stdin, stdout: io.stdout, stderr: io.stderr, root: ROOT });
      return 0;
    },
  },
};

export function help() {
  const lines = [
    `${pkg().name} ${pkg().version}: the Uniform Design command line`,
    "",
    `Usage: ${BIN()} <command> [options]`,
    "",
    "Commands:",
    ...Object.entries(COMMANDS).map(([name, c]) => `  ${name.padEnd(9)} ${c.summary}`),
    `  ${"help".padEnd(9)} Show this help, or help for one command`,
    "",
    `Run "${BIN()} help <command>" for its options. Exit codes: 0 done, 1 findings or a failed check, 2 usage error.`,
  ];
  return lines.join("\n");
}

const commandHelp = (name) => `Usage: ${BIN()} ${COMMANDS[name].usage}\n\n${COMMANDS[name].summary}.`;

export async function main(argv, io) {
  const [command, ...rest] = argv;
  if (!command || command === "help" || command === "--help" || command === "-h") {
    const topic = rest[0];
    io.out(topic && COMMANDS[topic] ? commandHelp(topic) : help());
    return 0;
  }
  if (command === "--version" || command === "-v" || command === "version") {
    io.out(pkg().version);
    return 0;
  }
  const spec = COMMANDS[command];
  if (!spec) {
    io.err(`Unknown command "${command}".\n`);
    io.err(help());
    return 2;
  }
  if (rest.includes("--help") || rest.includes("-h")) {
    io.out(commandHelp(command));
    return 0;
  }
  let parsed;
  try {
    parsed = parseArgs({ args: rest, options: spec.options, allowPositionals: true, strict: true });
  } catch (error) {
    io.err(`${error.message}\n\n${commandHelp(command)}`);
    return 2;
  }
  const args = { ...parsed.values, positionals: parsed.positionals, ignore: parsed.values.ignore || [] };
  try {
    const run = await spec.load();
    return await run(args, io);
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(`${command}: ${error.message}`);
      return 2;
    }
    throw error;
  }
}

// Text output through plain functions, so tests can capture it.
export function processIo() {
  return {
    cwd: process.cwd(),
    out: (text) => process.stdout.write(`${text}\n`),
    err: (text) => process.stderr.write(`${text}\n`),
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
  };
}
