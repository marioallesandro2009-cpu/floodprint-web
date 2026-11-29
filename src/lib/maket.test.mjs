import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_CM, SECONDS_TO_C, SPILL_CM, autoCm, floodedIds, overflowFill, parseParams } from "./maket.mjs";

test("naik otomatis mencapai lantai C tepat 40 detik, lalu berhenti di batas atas", () => {
  assert.equal(autoCm(0), 0);
  assert.equal(autoCm(SECONDS_TO_C), 16);
  assert.equal(autoCm(1000), MAX_CM);
  assert.ok(MAX_CM > SPILL_CM);
});

test("rumah tergenang berurutan A, B, C", () => {
  assert.deepEqual(floodedIds(7.9), []);
  assert.deepEqual(floodedIds(8), ["A"]);
  assert.deepEqual(floodedIds(11.5), ["A", "B"]);
  assert.deepEqual(floodedIds(16), ["A", "B", "C"]);
});

test("isi penampung dibatasi 0..1", () => {
  assert.equal(overflowFill(0), 0);
  assert.equal(overflowFill(10), 0.5);
  assert.equal(overflowFill(100), 1);
});

test("parameter URL", () => {
  assert.deepEqual(parseParams({}), { fixedCm: null, auto: false, record: false, labels: true });
  assert.equal(parseParams({ level: "0.5" }).fixedCm, MAX_CM / 2);
  assert.equal(parseParams({ level: "9" }).fixedCm, MAX_CM);
  assert.equal(parseParams({ level: "abc" }).fixedCm, null);
  assert.equal(parseParams({ auto: "1" }).auto, true);
  assert.equal(parseParams({ rekam: "1" }).auto, true);
  assert.equal(parseParams({ rekam: "1", level: "0.3" }).auto, false);
  assert.equal(parseParams({ label: "0" }).labels, false);
});
