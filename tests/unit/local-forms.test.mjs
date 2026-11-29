import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  createLocalFormService,
  migrations,
  migrationPlan,
  applyMigrations,
} from "../../server/local-forms.mjs";
const root = "http://localhost:4320";
const input = (extra = {}) => ({
  name: "Example Person",
  email: "person@example.test",
  message: "Please tell me more about the home.",
  consent: "yes",
  listingId: "bungalow",
  attemptKey: randomUUID(),
  ...extra,
});
async function setup(t, options = {}) {
  let now = 1000000;
  const app = createLocalFormService({ clock: () => now, ...options });
  t.after(() => app.close());
  const response = await app.handle(new Request(root + "/api/forms/session"));
  const cookie = response.headers.get("set-cookie").split(";")[0];
  const post = (
    payload,
    {
      path = "/api/inquiries",
      owner = cookie,
      accept = "application/json",
      origin = root,
      contentType = "application/json",
    } = {},
  ) =>
    app.handle(
      new Request(root + path, {
        method: "POST",
        headers: { cookie: owner, accept, origin, "Content-Type": contentType },
        body: contentType.includes("json") ? JSON.stringify(payload) : new URLSearchParams(payload),
      }),
      { clientAddress: "one-browser" },
    );
  return { app, post, cookie, time: () => now, advance: (ms) => (now += ms) };
}
test("a valid local inquiry persists and exactly one delayed test message is recorded", async (t) => {
  const { app, post, advance } = await setup(t);
  const result = await post(input());
  assert.equal(result.status, 202);
  const receipt = await result.json();
  assert.equal(receipt.canUndo, true);
  assert.equal(app.db.prepare("SELECT count(*) n FROM inquiries").get().n, 1);
  assert.deepEqual(await app.flushOutbox(), { delivered: 0, failed: 0 });
  advance(10001);
  assert.deepEqual(await app.flushOutbox(), { delivered: 1, failed: 0 });
  assert.equal(app.listMail().length, 1);
  assert.deepEqual(await app.flushOutbox(), { delivered: 0, failed: 0 });
  assert.equal(app.listMail().length, 1);
});
test("concurrent repeated submits return the original receipt without consuming extra rate slots", async (t) => {
  const { app, post } = await setup(t, { rateLimit: 1 });
  const payload = input();
  const responses = await Promise.all(Array.from({ length: 10 }, () => post(payload)));
  const receipts = await Promise.all(responses.map((r) => r.json()));
  assert.equal(new Set(receipts.map((r) => r.id)).size, 1);
  assert.equal(receipts.filter((r) => r.replayed).length, 9);
  assert.equal(app.listOutbox().length, 1);
  assert.equal(app.db.prepare("SELECT count(*) n FROM inquiries").get().n, 1);
});
test("edited retries and deliberately new attempts are not silently swallowed", async (t) => {
  const { app, post } = await setup(t);
  const payload = input();
  const a = await (await post(payload)).json();
  const b = await (
    await post({ ...payload, message: "I have a different question about the same home." })
  ).json();
  const c = await (await post({ ...payload, attemptKey: randomUUID() })).json();
  assert.equal(new Set([a.id, b.id, c.id]).size, 3);
  assert.equal(app.listOutbox().length, 3);
});
test("server validation returns field errors and never persists invalid payloads", async (t) => {
  const { app, post } = await setup(t);
  const result = await post(input({ name: "", email: "broken", message: "short", consent: false }));
  assert.equal(result.status, 422);
  assert.deepEqual(Object.keys((await result.json()).errors).sort(), ["consent", "email", "message", "name"]);
  assert.equal(app.listOutbox().length, 0);
});
test("honeypot submissions are accepted without storing data or delivering messages", async (t) => {
  const { app, post, advance } = await setup(t);
  assert.equal((await post(input({ website: "spam" }))).status, 202);
  advance(99999);
  await app.flushOutbox();
  assert.equal(app.db.prepare("SELECT count(*) n FROM inquiries").get().n, 0);
  assert.equal(app.listMail().length, 0);
});
test("rate limits survive new attempt keys and recover after the window", async (t) => {
  const { post, advance } = await setup(t, { rateLimit: 2 });
  assert.equal((await post(input())).status, 202);
  assert.equal((await post(input())).status, 202);
  const blocked = await post(input());
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("retry-after"), "60");
  advance(60001);
  assert.equal((await post(input())).status, 202);
});
test("Undo is repeat-safe and prevents delayed delivery", async (t) => {
  const { app, post, advance } = await setup(t);
  const saved = await (await post(input())).json();
  const path = `/api/inquiries/${saved.id}/undo`;
  assert.equal((await (await post({}, { path })).json()).status, "cancelled");
  assert.equal((await (await post({}, { path })).json()).replayed, true);
  advance(20000);
  await app.flushOutbox();
  assert.equal(app.listMail().length, 0);
});
test("a different browser cannot inspect or undo someone else's inquiry", async (t) => {
  const { app, post } = await setup(t);
  const saved = await (await post(input())).json();
  const stranger = `uniform_local_session=${randomUUID()}`;
  assert.equal((await post({}, { path: `/api/inquiries/${saved.id}/undo`, owner: stranger })).status, 404);
  const response = await app.handle(
    new Request(root + `/examples/inquiry/receipt/${saved.id}/`, { headers: { cookie: stranger } }),
  );
  assert.equal(response.status, 404);
  assert.doesNotMatch(await response.text(), /person@example.test|Please tell/);
});
test("missing sessions and cross-origin writes are rejected", async (t) => {
  const { post } = await setup(t);
  assert.equal((await post(input(), { owner: "" })).status, 403);
  assert.equal((await post(input(), { origin: "https://other.example" })).status, 403);
});
test("expired Undo does not claim a delivered message was recalled", async (t) => {
  const { app, post, advance } = await setup(t);
  const saved = await (await post(input())).json();
  advance(10001);
  await app.flushOutbox();
  assert.equal((await post({}, { path: `/api/inquiries/${saved.id}/undo` })).status, 409);
  assert.equal(app.listMail().length, 1);
});
test("transport failure retains the queue and retries exactly once into the test mailbox", async (t) => {
  let tries = 0;
  const { app, post, advance } = await setup(t, {
    transport: async () => {
      if (++tries === 1) throw Error("private diagnostic");
    },
  });
  await post(input());
  advance(10001);
  assert.deepEqual(await app.flushOutbox(), { delivered: 0, failed: 1 });
  assert.equal(app.listOutbox()[0].status, "queued");
  assert.equal(app.listMail().length, 0);
  advance(1001);
  assert.deepEqual(await app.flushOutbox(), { delivered: 1, failed: 0 });
  assert.equal(app.listMail().length, 1);
  assert.equal(tries, 2);
  await app.flushOutbox();
  assert.equal(tries, 2);
  assert.doesNotMatch(JSON.stringify(app.listOutbox()), /private diagnostic/);
});
test("native no-JavaScript submissions redirect to an owned receipt; errors preserve escaped answers", async (t) => {
  const { app, post, cookie } = await setup(t);
  const payload = input();
  const saved = await post(payload, {
    accept: "text/html",
    contentType: "application/x-www-form-urlencoded",
  });
  assert.equal(saved.status, 303);
  const receipt = await app.handle(
    new Request(root + saved.headers.get("location"), { headers: { cookie } }),
  );
  assert.equal(receipt.status, 200);
  assert.match(await receipt.text(), /Undo inquiry/);
  const invalid = await post(input({ name: '<script>alert("x")</script>', message: "short" }), {
    accept: "text/html",
    contentType: "application/x-www-form-urlencoded",
  });
  assert.equal(invalid.status, 422);
  const html = await invalid.text();
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /name="message"[^>]*>short<\/textarea>/);
});
test("oversized and malformed requests are rejected before persistence", async (t) => {
  const { app, post } = await setup(t);
  assert.equal((await post(input({ message: "x".repeat(18000) }))).status, 413);
  assert.equal(app.listOutbox().length, 0);
});
test("inquiries and idempotency receipts survive reopening the database", async () => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-form-")),
    path = join(dir, "forms.sqlite"),
    owner = randomUUID(),
    payload = input();
  let first = createLocalFormService({ databasePath: path, clock: () => 1000 });
  try {
    const cookie = first.cookie(owner);
    const req = () =>
      new Request(root + "/api/inquiries", {
        method: "POST",
        headers: { cookie, accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
    const a = await (await first.handle(req())).json();
    first.close();
    first = createLocalFormService({ databasePath: path, clock: () => 2000 });
    const b = await (await first.handle(req())).json();
    assert.equal(b.id, a.id);
    assert.equal(b.replayed, true);
  } finally {
    first.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("migration plan is read-only; upgrades back up data and repeated apply is a no-op", () => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-migration-")),
    path = join(dir, "forms.sqlite"),
    db = new DatabaseSync(path);
  try {
    assert.equal(migrationPlan(db).pending.length, 1);
    assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table'").get().n, 0);
    applyMigrations(db, { databasePath: path });
    db.prepare("INSERT INTO settings VALUES ('example','kept')").run();
    const steps = [
      ...migrations,
      { version: 2, name: "add-note", sql: "ALTER TABLE inquiries ADD COLUMN note TEXT" },
    ];
    const result = applyMigrations(db, { steps, databasePath: path });
    assert.ok(existsSync(result.backup));
    assert.equal(statSync(result.backup).mode & 0o777, 0o600);
    assert.equal(db.prepare("SELECT value FROM settings WHERE key='example'").get().value, "kept");
    assert.deepEqual(applyMigrations(db, { steps, databasePath: path }).applied, []);
    const backup = new DatabaseSync(result.backup, { readOnly: true });
    assert.equal(migrationPlan(backup).current, 1);
    backup.close();
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("failed migrations roll back and changed migration history is refused", () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    assert.throws(() =>
      applyMigrations(db, {
        steps: [
          ...migrations,
          { version: 2, name: "bad", sql: "CREATE TABLE partial (id TEXT); INVALID SQL" },
        ],
      }),
    );
    assert.equal(migrationPlan(db).current, 1);
    assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='partial'").get().n, 0);
    assert.throws(
      () => migrationPlan(db, [{ ...migrations[0], sql: migrations[0].sql + "-- changed" }]),
      /checksum/,
    );
  } finally {
    db.close();
  }
});
test("older packages refuse a newer database schema", () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db, {
      steps: [...migrations, { version: 2, name: "newer", sql: "CREATE TABLE newer (id TEXT)" }],
    });
    assert.throws(() => migrationPlan(db), /newer/);
  } finally {
    db.close();
  }
});

test("upgrades preserve pending delivery, Undo deadlines and retry receipts together", () => {
  const db = new DatabaseSync(":memory:");
  try {
    applyMigrations(db);
    db.prepare("INSERT INTO inquiries VALUES (?,?,?,?,?,?)").run(
      "inquiry",
      "owner",
      '{"message":"kept"}',
      100,
      10100,
      "queued",
    );
    db.prepare("INSERT INTO attempts VALUES (?,?,?,?,?)").run("owner", "attempt", "payload", "inquiry", 100);
    db.prepare(
      "INSERT INTO outbox (id,inquiry_id,recipient,body,due_at,status,tries) VALUES (?,?,?,?,?,?,?)",
    ).run("mail", "inquiry", "inquiries@example.test", "kept", 10100, "queued", 2);
    const tables = ["inquiries", "attempts", "outbox", "test_mail"];
    const snapshot = () => tables.map((table) => db.prepare(`SELECT * FROM ${table}`).all());
    const before = snapshot();
    const steps = [
      ...migrations,
      { version: 2, name: "add-delivery-index", sql: "CREATE INDEX outbox_due ON outbox(status,due_at)" },
    ];
    applyMigrations(db, { steps });
    assert.deepEqual(snapshot(), before);
    assert.deepEqual(applyMigrations(db, { steps }).applied, []);
    assert.deepEqual(snapshot(), before);
  } finally {
    db.close();
  }
});
