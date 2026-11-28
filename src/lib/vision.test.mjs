import assert from "node:assert/strict";
import { test } from "node:test";
import { assess, createHold, foreignShare, hsv, waterFill, waterMatcher } from "./vision.mjs";

const WHITE = [235, 235, 235];
const BLUE = [20, 90, 200];
const BROWN = [110, 70, 30];

/** Gambar 20x100: putih, lalu persegi berwarna [x, y, w, h, warna]. */
function frame(...rects) {
  const width = 20;
  const height = 100;
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y, w, h, c] of [[0, 0, width, height, WHITE], ...rects])
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) data.set([...c, 255], (j * width + i) * 4);
  return { data, width, height };
}

const box = { x: 0, y: 0, w: 20, h: 100 };
const isWater = waterMatcher(hsv(...BLUE), 25);

test("tinggi air dihitung dari dasar", () => {
  assert.equal(waterFill(frame([0, 60, 20, 40, BLUE]), box, isWater), 0.4);
  assert.equal(waterFill(frame(), box, isWater), 0);
});

test("pantulan tipis tidak memutus, benda biru jauh di atas tidak dihitung", () => {
  assert.equal(waterFill(frame([0, 60, 20, 40, BLUE], [0, 80, 20, 2, WHITE]), box, isWater), 0.4);
  assert.equal(waterFill(frame([0, 80, 20, 20, BLUE], [0, 10, 20, 10, BLUE]), box, isWater), 0.2);
});

test("benda asing terdeteksi, air tidak dianggap benda asing", () => {
  const empty = frame();
  assert.equal(foreignShare(frame([0, 50, 20, 50, BLUE]), empty, box, isWater), 0);
  assert.equal(foreignShare(frame([0, 90, 20, 10, BROWN]), empty, box, isWater), 0.1);
});

test("status mengikuti ambang", () => {
  const at = (h1, h2, object = false) => assess({ h1, h2, limit: 8, object });
  assert.equal(at(3, 3).level, "green");
  assert.deepEqual([at(4, 2.8).level, at(4, 2.8).cause], ["yellow", "blockage"]);
  assert.deepEqual([at(5, 2).level, at(5, 2).cause], ["red", "blockage"]);
  assert.deepEqual([at(6.6, 6.4).level, at(6.6, 6.4).cause], ["yellow", "high_flow"]);
  assert.deepEqual([at(8, 7.8).level, at(8, 7.8).cause], ["red", "high_flow"]);
  assert.deepEqual([at(2, 2, true).level, at(2, 2, true).cause], ["yellow", "blockage"]);
});

test("naik seketika, turun setelah bertahan", () => {
  const hold = createHold(3000);
  const green = { level: "green", waterLevelCm: 1 };
  const red = { level: "red", waterLevelCm: 8 };
  assert.equal(hold(0, green).level, "green");
  assert.equal(hold(100, red).level, "red");
  assert.equal(hold(200, green).level, "red");
  assert.equal(hold(3300, green).level, "green");
});
