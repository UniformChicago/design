import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  createLocalFormService,
  migrationPlan,
  applyMigrations,
  migrations,
} from "@uniformchicago/design/forms/local";
const databasePath = fileURLToPath(new URL("../.data/inquiries.sqlite", import.meta.url));
const command = process.argv[2] || "plan";
if (command === "plan") {
  if (!existsSync(databasePath)) {
    console.log(
      JSON.stringify(
        {
          current: 0,
          pending: migrations.map(({ version, name }) => ({ version, name })),
          initializeOnFirstRun: true,
        },
        null,
        2,
      ),
    );
    process.exit(0);
  }
  const db = new DatabaseSync(databasePath, { readOnly: true });
  try {
    const p = migrationPlan(db);
    console.log(
      JSON.stringify(
        { current: p.current, pending: p.pending.map(({ version, name }) => ({ version, name })) },
        null,
        2,
      ),
    );
  } finally {
    db.close();
  }
} else if (command === "migrate") {
  if (!existsSync(databasePath)) {
    const service = createLocalFormService({ databasePath });
    service.close();
    console.log("Initialized the current database schema.");
  } else {
    const db = new DatabaseSync(databasePath);
    try {
      console.log(JSON.stringify(applyMigrations(db, { databasePath }), null, 2));
    } finally {
      db.close();
    }
  }
} else if (command === "mail" || command === "drain") {
  const service = createLocalFormService({ databasePath });
  try {
    if (command === "drain") console.log(JSON.stringify(await service.flushOutbox()));
    console.log(JSON.stringify({ outbox: service.listOutbox(), mail: service.listMail() }, null, 2));
  } finally {
    service.close();
  }
} else {
  console.error("Use plan, migrate, mail, or drain.");
  process.exitCode = 2;
}
