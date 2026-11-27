import assert from "node:assert/strict";
import { test } from "node:test";
import { createEta } from "./eta.mjs";

const run = (heights, limit = 8) => {
  const eta = createEta();
  return heights.map((h, i) => eta(i * 500, h, limit)).at(-1);
};

test("air naik 0,1 cm per detik: 3 cm tersisa = 30 detik", () => {
  const heights = Array.from({ length: 21 }, (_, i) => 4 + i * 0.05);
  assert.equal(run(heights), 30);
});

test("air diam atau turun: tidak ada perkiraan", () => {
  assert.equal(run(Array(21).fill(4)), null);
  assert.equal(run(Array.from({ length: 21 }, (_, i) => 5 - i * 0.05)), null);
});

test("data baru sebentar: belum berani menebak", () => {
  assert.equal(run([4, 4.2, 4.4, 4.6]), null);
});

test("sudah melewati batas: 0 detik", () => {
  assert.equal(run(Array.from({ length: 21 }, (_, i) => 8 + i * 0.05)), 0);
});
