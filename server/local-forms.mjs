import { createHash, randomUUID } from "node:crypto";
import { openDatabase } from "./migrations.mjs";
import { messages as defaults } from "./messages.mjs";
export { applyMigrations, migrationPlan, migrations } from "./migrations.mjs";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
class Problem extends Error {
  constructor(status, code, fields = {}, extra = {}) {
    super(code);
    Object.assign(this, { status, code, fields, extra });
  }
}
export function normalizeInquiry(input) {
  const text = (key) => (typeof input[key] === "string" ? input[key].trim().normalize("NFC") : "");
  return {
    name: text("name"),
    email: text("email").toLowerCase(),
    message: text("message").replace(/\r\n/g, "\n"),
    consent: input.consent === true || input.consent === "yes",
    listingId: text("listingId"),
  };
}
export function createLocalFormService({
  databasePath = ":memory:",
  clock = Date.now,
  undoMs = 10000,
  rateLimit = 5,
  rateWindowMs = 60000,
  retryMs = 1000,
  recipient = "inquiries@example.test",
  transport,
  messages = {},
} = {}) {
  if (!Number.isSafeInteger(undoMs) || undoMs < 0 || !Number.isSafeInteger(rateLimit) || rateLimit < 1)
    throw new Error("Invalid local form service configuration");
  const words = { ...defaults, ...messages };
  const db = openDatabase(databasePath);
  db.prepare("INSERT OR IGNORE INTO settings VALUES ('rate_salt',?)").run(randomUUID());
  const salt = db.prepare("SELECT value FROM settings WHERE key='rate_salt'").get().value;
  const ownerHash = (owner) => digest(`${salt}:owner:${owner}`);
  const statement = (sql, ...args) => db.prepare(sql).run(...args);
  const transaction = (work) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  const getInquiry = (id, owner) =>
    db.prepare("SELECT * FROM inquiries WHERE id=? AND owner_hash=?").get(id, ownerHash(owner));
  const receipt = (row) => ({
    id: row.id,
    status: row.status,
    undoUntil: row.undo_until,
    canUndo: row.status === "queued" && clock() < row.undo_until,
    message: row.status === "cancelled" ? words.undone : words.saved,
  });
  const validate = (data) => {
    const errors = {};
    if (!data.name || data.name.length > 100) errors.name = words.name;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254) errors.email = words.email;
    if (data.message.length < 10 || data.message.length > 4000) errors.message = words.message;
    if (!data.consent) errors.consent = words.consent;
    if (!/^[a-z0-9-]{0,80}$/.test(data.listingId)) errors.listingId = words.listingId;
    return errors;
  };
  function submit(input, { owner, clientAddress = "local" }) {
    if (input.website) return { accepted: true, message: words.saved, canUndo: false };
    if (typeof input.attemptKey !== "string" || !uuid.test(input.attemptKey))
      throw new Problem(400, "attempt");
    const data = normalizeInquiry(input),
      hash = digest(JSON.stringify(data)),
      at = clock(),
      ownerId = ownerHash(owner);
    const previous = db
      .prepare(
        "SELECT inquiries.* FROM attempts JOIN inquiries ON inquiries.id=attempts.inquiry_id WHERE attempts.owner_hash=? AND attempt_key=? AND payload_hash=? AND attempts.created_at>?",
      )
      .get(ownerId, input.attemptKey, hash, at - 86400000);
    if (previous) return { ...receipt(previous), replayed: true };
    transaction(() => {
      statement("DELETE FROM rate_events WHERE created_at<?", at - rateWindowMs);
      const client = digest(`${salt}:client:${clientAddress}`);
      if (db.prepare("SELECT count(*) AS n FROM rate_events WHERE client_hash=?").get(client).n >= rateLimit)
        throw new Problem(429, "rateLimit", {}, { retryAfter: Math.ceil(rateWindowMs / 1000) });
      statement("INSERT INTO rate_events VALUES (?,?)", client, at);
    });
    const errors = validate(data);
    if (Object.keys(errors).length) throw new Problem(422, "validation", errors);
    return transaction(() => {
      statement("DELETE FROM attempts WHERE created_at<=?", at - 86400000);
      const duplicate = db
        .prepare(
          "SELECT inquiries.* FROM attempts JOIN inquiries ON inquiries.id=attempts.inquiry_id WHERE attempts.owner_hash=? AND attempt_key=? AND payload_hash=?",
        )
        .get(ownerId, input.attemptKey, hash);
      if (duplicate) return { ...receipt(duplicate), replayed: true };
      const id = randomUUID(),
        due = at + undoMs;
      statement(
        "INSERT INTO inquiries VALUES (?,?,?,?,?,?)",
        id,
        ownerId,
        JSON.stringify(data),
        at,
        due,
        "queued",
      );
      statement("INSERT INTO attempts VALUES (?,?,?,?,?)", ownerId, input.attemptKey, hash, id, at);
      statement(
        "INSERT INTO outbox(id,inquiry_id,recipient,body,due_at,status) VALUES (?,?,?,?,?,?)",
        id,
        id,
        recipient,
        JSON.stringify(data),
        due,
        "queued",
      );
      return receipt(getInquiry(id, owner));
    });
  }
  function undo(id, owner) {
    return transaction(() => {
      const row = getInquiry(id, owner);
      if (!row) throw new Problem(404, "missing");
      if (row.status === "cancelled") return { ...receipt(row), replayed: true };
      const mail = db.prepare("SELECT status FROM outbox WHERE inquiry_id=?").get(id);
      if (clock() >= row.undo_until || row.status !== "queued" || mail.status !== "queued")
        throw new Problem(409, "tooLate");
      statement("UPDATE outbox SET status='cancelled' WHERE inquiry_id=?", id);
      statement("UPDATE inquiries SET status='cancelled' WHERE id=?", id);
      return receipt(getInquiry(id, owner));
    });
  }
  let draining = null;
  async function flushOutbox() {
    if (draining) return draining;
    draining = (async () => {
      const due = db
        .prepare("SELECT * FROM outbox WHERE status='queued' AND due_at<=? ORDER BY due_at,id")
        .all(clock());
      let delivered = 0,
        failed = 0;
      for (const item of due) {
        if (
          statement(
            "UPDATE outbox SET status='sending',tries=tries+1 WHERE id=? AND status='queued'",
            item.id,
          ).changes !== 1
        )
          continue;
        try {
          if (transport)
            await transport({
              id: item.id,
              inquiryId: item.inquiry_id,
              recipient: item.recipient,
              body: JSON.parse(item.body),
            });
          transaction(() => {
            statement(
              "INSERT OR IGNORE INTO test_mail VALUES (?,?,?,?,?)",
              item.id,
              item.inquiry_id,
              item.recipient,
              item.body,
              clock(),
            );
            statement(
              "UPDATE outbox SET status='delivered',delivered_at=?,last_error=NULL WHERE id=?",
              clock(),
              item.id,
            );
            statement("UPDATE inquiries SET status='delivered' WHERE id=?", item.inquiry_id);
          });
          delivered++;
        } catch {
          statement(
            "UPDATE outbox SET status='queued',due_at=?,last_error='Test transport failed' WHERE id=?",
            clock() + retryMs,
            item.id,
          );
          failed++;
        }
      }
      return { delivered, failed };
    })();
    try {
      return await draining;
    } finally {
      draining = null;
    }
  }
  // This transport is local-only and idempotent. A crash before the status commit can safely be replayed.
  statement("UPDATE outbox SET status='queued' WHERE status='sending'");
  const cookieName = "uniform_local_session";
  function session(request) {
    const value = request.headers
      .get("cookie")
      ?.split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
    return value && uuid.test(value) ? value : null;
  }
  const cookie = (owner) => `${cookieName}=${owner}; Path=/; HttpOnly; SameSite=Strict`;
  function headers(request, owner) {
    const h = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    if (!session(request)) h.set("Set-Cookie", cookie(owner));
    return h;
  }
  const shell = (title, content) =>
    `<!doctype html><html lang="en" data-u-brand="uniform"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><link rel="stylesheet" href="/uniform/design.css"><link rel="stylesheet" href="/uniform/uniform.css"><script src="/theme.js"></script></head><body class="u-root"><main class="u-shell-layout u-shell-main"><a href="/examples/inquiry/">Back to the form</a><h1 class="u-page-title">${escape(title)}</h1>${content}</main></body></html>`;
  const fields = (input, errors) =>
    `<form method="post" action="/api/inquiries"><input type="hidden" name="attemptKey" value="${escape(input.attemptKey && uuid.test(input.attemptKey) ? input.attemptKey : randomUUID())}"><input type="hidden" name="listingId" value="${escape(input.listingId || "")}">${["name", "email", "message"].map((key) => `<div class="u-field"><label for="${key}">${escape(key[0].toUpperCase() + key.slice(1))}</label>${key === "message" ? `<textarea id="${key}" name="${key}" required minlength="10" maxlength="4000" ${errors[key] ? `aria-invalid="true" aria-describedby="${key}-error"` : ""}>${escape(input[key] || "")}</textarea>` : `<input id="${key}" name="${key}" type="${key === "email" ? "email" : "text"}" required maxlength="${key === "email" ? 254 : 100}" autocomplete="${key}" value="${escape(input[key] || "")}" ${errors[key] ? `aria-invalid="true" aria-describedby="${key}-error"` : ""}>`}${errors[key] ? `<p id="${key}-error" class="u-hint">${escape(errors[key])}</p>` : ""}</div>`).join("")}<div class="u-field"><label><input type="checkbox" name="consent" value="yes" required ${input.consent === true || input.consent === "yes" ? "checked" : ""}> I agree to be contacted about this inquiry.</label>${errors.consent ? `<p>${escape(errors.consent)}</p>` : ""}</div><button class="u-button" type="submit">${escape(words.send)}</button></form>`;
  async function payload(request) {
    const reader = request.body?.getReader();
    let bytes = 0;
    const chunks = [];
    if (reader)
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (bytes > 16384) {
          await reader.cancel();
          throw new Problem(413, "tooLarge");
        }
        chunks.push(value);
      }
    const text = Buffer.concat(chunks).toString("utf8");
    try {
      if (request.headers.get("content-type")?.includes("application/json")) {
        const result = JSON.parse(text);
        if (!result || typeof result !== "object" || Array.isArray(result)) throw Error();
        return result;
      }
      if (request.headers.get("content-type")?.includes("application/x-www-form-urlencoded"))
        return Object.fromEntries(new URLSearchParams(text));
      throw new Problem(415, "invalidBody");
    } catch (error) {
      if (error instanceof Problem) throw error;
      throw new Problem(400, "invalidBody");
    }
  }
  async function handle(request, { clientAddress = "local" } = {}) {
    const url = new URL(request.url),
      owner = session(request) || randomUUID(),
      h = headers(request, owner),
      json = request.headers.get("accept")?.includes("application/json");
    let input = {};
    const respond = (value, status = 200) => {
      h.set("Content-Type", "application/json; charset=utf-8");
      return new Response(JSON.stringify(value), { status, headers: h });
    };
    try {
      if (request.method === "GET" && url.pathname === "/api/forms/session")
        return respond({ attemptKey: randomUUID() });
      const receiptPath = url.pathname.match(/^\/examples\/inquiry\/receipt\/([a-f0-9-]{36})\/?$/i);
      if (request.method === "GET" && receiptPath) {
        const row = getInquiry(receiptPath[1], owner);
        if (!row) throw new Problem(404, "missing");
        const result = receipt(row);
        h.set("Content-Type", "text/html; charset=utf-8");
        return new Response(
          shell(
            row.status === "cancelled" ? "Inquiry cancelled" : "Inquiry saved",
            `<p role="status">${escape(result.message)}</p>${result.canUndo ? `<form action="/api/inquiries/${row.id}/undo" method="post"><button class="u-button" type="submit">Undo inquiry</button></form>` : ""}<p><a href="/examples/inquiry/">${escape(words.another)}</a></p>`,
          ),
          { headers: h },
        );
      }
      if (request.method !== "POST") throw new Problem(405, "invalidBody");
      if (!session(request)) throw new Problem(403, "session");
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin) throw new Problem(403, "origin");
      const undoPath = url.pathname.match(/^\/api\/inquiries\/([a-f0-9-]{36})\/undo$/i);
      let result;
      if (undoPath) result = undo(undoPath[1], owner);
      else if (url.pathname === "/api/inquiries") {
        input = await payload(request);
        result = submit(input, { owner, clientAddress });
      } else throw new Problem(404, "missing");
      if (json) return respond(result, result.replayed ? 200 : 202);
      if (!result.id) {
        h.set("Content-Type", "text/html; charset=utf-8");
        return new Response(shell("Inquiry saved", `<p>${escape(result.message)}</p>`), { headers: h });
      }
      h.set("Location", `/examples/inquiry/receipt/${result.id}/`);
      return new Response(null, { status: 303, headers: h });
    } catch (error) {
      const problem = error instanceof Problem ? error : new Problem(503, "unavailable");
      const message = words[problem.code] || words.unavailable;
      if (problem.extra.retryAfter) h.set("Retry-After", String(problem.extra.retryAfter));
      if (json) return respond({ code: problem.code, message, errors: problem.fields }, problem.status);
      h.set("Content-Type", "text/html; charset=utf-8");
      return new Response(
        shell(
          "Review your inquiry",
          `<p role="alert">${escape(message)}</p>${Object.keys(input).length ? fields(input, problem.fields) : ""}`,
        ),
        { status: problem.status, headers: h },
      );
    }
  }
  return {
    handle,
    flushOutbox,
    db,
    session,
    cookie,
    issueSession: () => randomUUID(),
    listMail: () =>
      db
        .prepare("SELECT id,inquiry_id,recipient,body,delivered_at FROM test_mail ORDER BY delivered_at,id")
        .all(),
    listOutbox: () =>
      db.prepare("SELECT id,status,due_at,tries,last_error FROM outbox ORDER BY due_at,id").all(),
    close: () => db.close(),
  };
}
