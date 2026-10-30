import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { deriveMetrics, relativeTime, withMetrics } from "../../site/data/draftline.mjs";

const root = new URL("../../", import.meta.url).pathname;
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const data = read("site/data/draftline.json");
const manifest = read("tests/fixtures/sample-media-manifest.json");

const refs = (p) => [...p.media.photos, ...p.media.panoramas, ...p.media.tour.map((t) => t.poster)];
const paths = (ref) => [...Object.values(ref.webp), ref.fallback];

test("the dataset carries the honesty note and a fictional brokerage", () => {
  assert.equal(data.note, "Fictional brokerage, people and listings. Photos are AI-generated samples.");
  assert.equal(data.brokerage.name, "Draftline Realty");
  assert.equal(data.brokerage.fictional, true);
  assert.equal(data.demoDate, "2026-11-02");
});

test("properties match the manifest names, neighborhoods, prices and facts", () => {
  assert.deepEqual(data.properties.map((p) => p.id).sort(), Object.keys(manifest.properties).sort());
  for (const p of data.properties) {
    const m = manifest.properties[p.id];
    assert.equal(p.name, m.name);
    assert.equal(p.neighborhoodLabel, m.neighborhoodLabel);
    assert.match(p.neighborhoodLabel, /\(Fictional\)$/);
    assert.equal(p.price, m.price);
    assert.deepEqual(p.facts, m.facts);
  }
});

test("every media file exists, has alt text and a room label", () => {
  for (const p of data.properties) {
    for (const ref of refs(p)) {
      assert.ok(ref.alt?.length > 10, `${ref.id} needs alt text`);
      assert.ok(ref.room, `${ref.id} needs a room label`);
      assert.ok(Object.keys(ref.webp).length >= 2, `${ref.id} needs width variants`);
      for (const f of paths(ref)) assert.ok(existsSync(join(root, "site", f)), `${f} is missing`);
    }
    for (const t of p.media.tour) {
      assert.ok(t.alt && t.poster, `${t.id} needs alt text and a poster`);
      assert.ok(existsSync(join(root, "site", t.video)), `${t.video} is missing`);
    }
    if (p.media.plan) {
      assert.ok(p.media.plan.alt);
      assert.ok(existsSync(join(root, "site", p.media.plan.src)));
    }
  }
  for (const h of data.heroes)
    for (const f of paths(h)) assert.ok(existsSync(join(root, "site", f)), `${f} is missing`);
});

test("alt text and plan rooms come from the manifest", () => {
  const byFile = new Map(manifest.files.map((f) => [`${f.property}/${f.file.split("/").pop()}`, f]));
  for (const p of data.properties)
    for (const ref of p.media.photos) {
      const source = byFile.get(`${p.id}/${ref.id.slice(p.id.length + 1)}.jpg`);
      assert.ok(source, `${ref.id} has no manifest entry`);
      assert.equal(ref.alt, source.alt);
      assert.equal(ref.planRoom, source.planRoom);
    }
});

test("no two properties share a photo", () => {
  const seen = new Map();
  for (const p of data.properties)
    for (const ref of [...refs(p), ...p.media.tour.map((t) => ({ webp: {}, fallback: t.video }))])
      for (const f of paths(ref)) {
        assert.ok(!seen.has(f) || seen.get(f) === p.id, `${f} is used by ${seen.get(f)} and ${p.id}`);
        seen.set(f, p.id);
      }
  for (const p of data.properties)
    assert.ok(p.media.photos.every((ref) => ref.fallback.includes(`media/${p.id}/`)));
});

test("people, deals and the activity log are consistent", () => {
  const ids = new Set(data.people.map((x) => x.id));
  assert.equal(data.people.filter((x) => x.role === "Agent").length, 3);
  assert.equal(data.people.filter((x) => x.role === "Managing broker").length, 1);
  assert.equal(data.people.filter((x) => x.role === "Buyer" || x.role === "Seller").length, 4);
  const statuses = ["Active", "Pending", "Under contract", "Sold", "Coming soon"];
  assert.deepEqual(data.deals.map((d) => d.status).sort(), [...statuses].sort());
  const states = new Set(["Needed", "Uploaded", "In review", "Done"]);
  for (const d of data.deals) {
    assert.ok(
      data.properties.some((p) => p.id === d.propertyId && p.status === d.status && p.dealId === d.id),
    );
    for (const k of ["clientId", "agentId"]) assert.ok(ids.has(d[k]), `${d.id}.${k}`);
    assert.deepEqual(
      d.documents.map((x) => x.type),
      ["Pre-approval letter", "Disclosure", "Inspection report", "Closing statement"],
    );
    for (const x of d.documents) assert.ok(states.has(x.state));
  }
  const thread = data.deals.find((d) => d.id === "deal-bungalow").thread;
  assert.deepEqual(
    thread.map((t) => t.kind),
    ["offer", "counter", "email-draft"],
  );
  assert.equal(thread[2].state, "In review");
  assert.equal(thread[2].approval.on.status, "Under contract");
  assert.ok(thread[2].approval.on.closingDate);
  for (const a of data.activity) {
    assert.ok(ids.has(a.actor), a.id);
    assert.ok(Date.parse(a.at) <= Date.parse("2026-11-03T00:00:00Z"));
  }
  assert.ok(data.activity.some((a) => a.provenance === "Drafted by agent"));
  assert.ok(data.activity.some((a) => a.provenance === "You approved"));
});

test("dashboard metrics are derived from the deals", () => {
  const m = deriveMetrics(data);
  const open = data.deals.filter((d) => d.status !== "Sold");
  assert.equal(
    m.pipeline,
    open.reduce((s, d) => s + d.value, 0),
  );
  assert.equal(m.pipeline, 3088000);
  const soon = open.filter(
    (d) => d.closingDate && d.closingDate >= "2026-11-02" && d.closingDate <= "2026-12-02",
  );
  assert.equal(m.closingsIn30Days, soon.length);
  assert.equal(m.closingsIn30Days, 2);
  assert.equal(m.commissionPending, Math.round(638000 * 0.03 + 505000 * 0.025));
  assert.equal(m.commissionPending, 31765);
  const inReview =
    data.deals.flatMap((d) => d.documents).filter((x) => x.state === "In review").length +
    data.deals.flatMap((d) => d.thread ?? []).filter((t) => t.state === "In review").length;
  assert.equal(m.reviewQueue, inReview);
  assert.equal(m.reviewQueue, 3);
  assert.deepEqual(withMetrics(data).metrics, m);
});

test("metrics follow the records when they change", () => {
  const changed = structuredClone(data);
  changed.deals.find((d) => d.status === "Active").status = "Sold";
  changed.deals.find((d) => d.id === "deal-condo").documents[0].state = "In review";
  const m = deriveMetrics(changed);
  assert.equal(m.pipeline, 3088000 - 765000);
  assert.equal(m.reviewQueue, 4);
});

test("relative times count from the fixed demo date", () => {
  assert.equal(relativeTime("2026-11-01T16:20:00Z", data, "en"), "17 hours ago");
  assert.equal(relativeTime("2026-10-30T11:05:00Z", data, "en"), "3 days ago");
});

test("the media folder stays out of the npm package", () => {
  const pkg = read("package.json");
  assert.ok(!pkg.files.some((f) => f.startsWith("site")));
  const out = execFileSync("npm", ["pack", "--dry-run", "--json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const files = JSON.parse(out)[0].files.map((f) => f.path);
  assert.ok(files.length > 0);
  // The one exception is the small set of photos a pattern's integration.assets declares, so that
  // `design init --map` can copy a working page: they ship under dist/media, within a size ceiling.
  const shipped = files.filter((f) => /^dist\/media\//.test(f));
  assert.deepEqual(
    files.filter((f) => /^site\/|^media\/|\.(webp|mp4)$/.test(f) && !shipped.includes(f)),
    [],
  );
  assert.ok(
    shipped.every((f) => /\.(webp|jpg)$/.test(f)),
    "only still photos",
  );
  const bytes = JSON.parse(out)[0]
    .files.filter((f) => shipped.includes(f.path))
    .reduce((n, f) => n + f.size, 0);
  assert.ok(bytes <= 4_000_000, `declared photos weigh ${bytes} bytes`);
});

test("the import script is a dev tool, not part of the build", () => {
  const pkg = read("package.json");
  assert.ok(!Object.values(pkg.scripts).some((s) => s.includes("import-media")));
  assert.ok(existsSync(join(root, "scripts/import-media.mjs")));
  assert.ok(readdirSync(join(root, "site/media")).includes("bungalow"));
});
