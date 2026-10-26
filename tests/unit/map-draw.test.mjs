import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { behaviorSource } from "../support/behaviors.mjs";

// The geometry the area tools filter by: pure functions, the same whichever renderer draws the map.
const scope = { document: {}, matchMedia: () => ({ matches: false }) };
vm.runInNewContext(behaviorSource("map-draw"), scope);
const { inside, circle, distance } = scope.UniformMapDraw;

test("a place is inside a ring when a ray from it crosses the ring an odd number of times", () => {
  const ring = [
    [-87.7, 41.8],
    [-87.6, 41.8],
    [-87.6, 41.9],
    [-87.7, 41.9],
    [-87.7, 41.8],
  ];
  assert.equal(inside(ring, [41.85, -87.65]), true);
  assert.equal(inside(ring, [41.95, -87.65]), false);
  assert.equal(inside(ring, [41.85, -87.5]), false);
  // A concave ring (places are [latitude, longitude], ring points [longitude, latitude]): the notch is outside.
  const notch = [
    [0, 0],
    [4, 0],
    [4, 4],
    [2, 1],
    [0, 4],
    [0, 0],
  ];
  assert.equal(inside(notch, [1, 3]), true);
  assert.equal(inside(notch, [3, 0.1]), true);
  assert.equal(inside(notch, [3, 2]), false);
});

test("a radius draws a closed ring whose points are all that far from the center", () => {
  const center = [41.9, -87.65];
  const ring = circle(center, 1000);
  assert.deepEqual(ring[0], ring.at(-1));
  assert.ok(ring.length > 32);
  for (const [lng, lat] of ring) assert.ok(Math.abs(distance(center, [lat, lng]) - 1000) < 1);
  assert.equal(inside(ring, center), true);
  assert.equal(inside(ring, [41.92, -87.65]), false);
});

test("distance is in meters", () => {
  assert.ok(Math.abs(distance([0, 0], [0, 1]) - 111195) < 100);
  assert.equal(distance([41.9, -87.6], [41.9, -87.6]), 0);
});
