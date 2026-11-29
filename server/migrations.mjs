import { createHash, randomUUID } from "node:crypto";
import { chmodSync, mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const initial = `
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE inquiries (id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, payload TEXT NOT NULL, created_at INTEGER NOT NULL, undo_until INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','cancelled','delivered')));
CREATE TABLE attempts (owner_hash TEXT NOT NULL, attempt_key TEXT NOT NULL, payload_hash TEXT NOT NULL, inquiry_id TEXT NOT NULL REFERENCES inquiries(id), created_at INTEGER NOT NULL, PRIMARY KEY(owner_hash,attempt_key,payload_hash));
CREATE TABLE rate_events (client_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX rate_events_client_time ON rate_events(client_hash,created_at);
CREATE TABLE outbox (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL UNIQUE REFERENCES inquiries(id), recipient TEXT NOT NULL, body TEXT NOT NULL, due_at INTEGER NOT NULL, status TEXT NOT NULL CHECK(status IN ('queued','sending','delivered','cancelled')), tries INTEGER NOT NULL DEFAULT 0, delivered_at INTEGER, last_error TEXT);
CREATE TABLE test_mail (id TEXT PRIMARY KEY, inquiry_id TEXT NOT NULL UNIQUE REFERENCES inquiries(id), recipient TEXT NOT NULL, body TEXT NOT NULL, delivered_at INTEGER NOT NULL);
`;
export const migrations = [{ version: 1, name: "local-inquiries-and-outbox", sql: initial }];
const checksum = (migration) => createHash("sha256").update(migration.sql).digest("hex");
const tables = (db) =>
  db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    .all()
    .map((row) => row.name);
export function migrationPlan(db, steps = migrations) {
  const versions = steps.map((step) => step.version);
  if (versions.some((v, i) => v !== i + 1))
    throw new Error("Migrations must be ordered, contiguous, and start at 1.");
  const names = tables(db);
  const applied = names.includes("schema_migrations")
    ? db.prepare("SELECT * FROM schema_migrations ORDER BY version").all()
    : [];
  if (names.length && !names.includes("schema_migrations"))
    throw new Error("Unrecognized database schema; no migration was applied.");
  for (let i = 0; i < applied.length; i++) {
    const row = applied[i],
      expected = steps[i];
    if (!expected || row.version !== expected.version)
      throw new Error(
        "Database schema is newer than or incompatible with this package; no migration was applied.",
      );
    if (row.checksum !== checksum(expected) || row.name !== expected.name)
      throw new Error(`Migration ${row.version} checksum mismatch; no migration was applied.`);
  }
  return { current: applied.length, pending: steps.slice(applied.length), empty: !names.length };
}
export function applyMigrations(
  db,
  { steps = migrations, databasePath = ":memory:", backupDirectory, now = Date.now } = {},
) {
  const plan = migrationPlan(db, steps);
  if (!plan.pending.length) return { current: plan.current, applied: [], backup: null };
  let backup = null;
  if (!plan.empty && databasePath !== ":memory:") {
    const directory = backupDirectory || join(dirname(databasePath), "backups");
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    backup = join(directory, `${basename(databasePath)}.v${plan.current}.${now()}.${randomUUID()}.sqlite`);
    db.prepare("VACUUM INTO ?").run(backup);
    chmodSync(backup, 0o600);
  }
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  db.exec("BEGIN IMMEDIATE");
  try {
    const lockedPlan = migrationPlan(db, steps);
    if (lockedPlan.current !== plan.current)
      throw new Error("Database changed while preparing migration. Run the plan again.");
    db.exec(
      "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL)",
    );
    for (const step of plan.pending) {
      db.exec(step.sql);
      db.prepare("INSERT INTO schema_migrations VALUES (?,?,?,?)").run(
        step.version,
        step.name,
        checksum(step),
        now(),
      );
    }
    if (db.prepare("PRAGMA foreign_key_check").all().length)
      throw new Error("Migration violates database relationships; changes were rolled back.");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { current: steps.length, applied: plan.pending.map((step) => step.version), backup };
}
export function openDatabase(path = ":memory:", { migrate = false } = {}) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path);
  if (path !== ":memory:") chmodSync(path, 0o600);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;");
  try {
    const plan = migrationPlan(db);
    if (plan.pending.length && !plan.empty && !migrate)
      throw new Error(
        "Database migration required. Run npm run db:plan, then npm run db:migrate. Existing data was not changed.",
      );
    if (plan.pending.length) applyMigrations(db, { databasePath: path });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
