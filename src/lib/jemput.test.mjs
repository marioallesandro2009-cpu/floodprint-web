import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONFIG,
  DEMO,
  act,
  checkShelterCode,
  color,
  createDeadlines,
  houseCode,
  initialState,
  offerFor,
  rank,
  shelterCode,
  tick,
} from "./jemput.mjs";

const SECRET = "test";
const houses = [
  { id: "A", label: "House A", floorCm: 8 },
  { id: "B", label: "House B", floorCm: 11 },
];

/** Air naik 0,1 cm per detik dari 2 cm; kembalikan tenggat setelah `seconds` detik. */
function rising(seconds, list = houses) {
  const deadlines = createDeadlines(list);
  let result = null;
  for (let s = 0; s <= seconds; s++) result = deadlines(s * 1000, 2 + s * 0.1);
  return result;
}

test("tenggat per rumah dari tinggi lantai dan laju naik", () => {
  const d = rising(5); // air 2,5 cm pada detik 5
  assert.equal(Math.round((d.A - 5000) / 1000), 55); // (8 - 2,5) / 0,1
  assert.equal(Math.round((d.B - 5000) / 1000), 85);
});

test("belum ada tenggat bila air tidak naik, nol bila sudah sampai lantai", () => {
  const deadlines = createDeadlines(houses);
  let d;
  for (let s = 0; s <= 6; s++) d = deadlines(s * 1000, 3);
  assert.equal(d.A, null);
  const flooded = createDeadlines(houses);
  for (let s = 0; s <= 6; s++) d = flooded(s * 1000, 9);
  assert.equal(d.A, 6000);
});

function demo(now = 0) {
  return initialState(DEMO, now);
}

/** Keadaan dengan tenggat tetap (detik dari sekarang) per rumah. */
function withDeadlines(state, seconds, now = 0) {
  const deadlines = Object.fromEntries(Object.entries(seconds).map(([id, s]) => [id, s === null ? null : now + s * 1000]));
  return { ...state, deadlines };
}

test("prioritas: sisa waktu tersempit di atas, seri yang lebih sulit dulu", () => {
  // A 150 dtk - 90 = 60; B 150 - 60 = 90; C 180 - 120 = 60 (seri dengan A, Pak Darto lebih sulit)
  const state = withDeadlines(demo(), { A: 150, B: 150, C: 180 });
  assert.deepEqual(
    rank(state, 0).map((r) => r.person.id),
    ["darto", "sumi", "rina", "dimas"],
  );
});

test("penolong hanya yang rumahnya aman sampai tugas selesai, satu tugas aktif", () => {
  // Rumah C (Budi, Pak RT) tinggal 100 dtk: cukup untuk tugas 90 dtk, tidak cukup untuk 120 dtk.
  let state = withDeadlines(demo(), { A: 150, B: 400, C: 100 });
  assert.equal(offerFor(state, "budi", 0)?.id, "sumi");
  assert.equal(offerFor(state, "rt", 0)?.id, "sumi"); // Pak Darto (120 dtk) tidak ditawarkan ke rumah C
  state = act(state, 0, { type: "claim", helperId: "budi", personId: "sumi" }, SECRET);
  assert.equal(offerFor(state, "budi", 0), null); // sudah punya tugas aktif
  assert.throws(() => act(state, 0, { type: "claim", helperId: "rt", personId: "darto" }, SECRET), /can't take/);
  assert.throws(() => act(state, 0, { type: "claim", helperId: "sari", personId: "sumi" }, SECRET), /already taken/);
});

test("alur lengkap dan verifikasi per orang", () => {
  let state = withDeadlines(demo(), { A: 300, B: 300, C: 600 });
  const now = 10_000;
  state = act(state, now, { type: "claim", helperId: "sari", personId: "rina" }, SECRET);
  assert.throws(() => act(state, now, { type: "pickup", helperId: "sari", personId: "rina", code: houseCode("A") }, SECRET), /Wrong code/);
  state = act(state, now, { type: "pickup", helperId: "sari", personId: "rina", code: houseCode("B") }, SECRET);
  assert.throws(() => act(state, now, { type: "arrive", helperId: "sari", personId: "rina", code: "XXXXXX" }, SECRET), /Wrong/);
  state = act(state, now, { type: "arrive", helperId: "sari", personId: "rina", code: shelterCode(now, SECRET) }, SECRET);
  assert.equal(color(state.tasks.rina.status), "yellow");
  state = act(state, now, { type: "verify", personId: "rina" }, SECRET);
  assert.equal(color(state.tasks.rina.status), "green");
  // Satu rumah, orang lain belum aman.
  assert.equal(state.tasks.dimas.status, "waiting");
  assert.throws(() => act(state, now, { type: "verify", personId: "dimas" }, SECRET), /not reached/);
});

test("menolak dan tidak ditemukan berwarna merah dan tidak bisa diverifikasi", () => {
  let state = withDeadlines(demo(), { A: 300, B: 300, C: 600 });
  state = act(state, 0, { type: "claim", helperId: "sari", personId: "darto" }, SECRET);
  state = act(state, 0, { type: "refuse", helperId: "sari", personId: "darto" }, SECRET);
  assert.equal(color(state.tasks.darto.status), "red");
  assert.throws(() => act(state, 0, { type: "verify", personId: "darto" }, SECRET));
  assert.equal(rank(state, 0)[0].person.id, "darto");
});

test("eskalasi: siar ulang, tugas macet, Tim SAR, kuning terlalu lama naik", () => {
  const deadlines = { A: 150_000, B: 400_000, C: 600_000 };
  let state = { ...demo(0), deadlines };
  state = tick(state, CONFIG.claimTimeoutS * 1000, 3, deadlines);
  assert.equal(state.tasks.sumi.round, 2);

  state = act(state, 21_000, { type: "claim", helperId: "budi", personId: "rina" }, SECRET);
  state = tick(state, 21_000 + CONFIG.stuckS * 1000, 3, deadlines);
  assert.equal(state.tasks.rina.status, "waiting");
  assert.ok(state.tasks.rina.declined.includes("budi"));

  // Nenek Sumi: tenggat 150 dtk, lama jemput 90 dtk; pada detik 45 sisa waktu 15 dtk -> SAR.
  state = tick(state, 45_000, 6, deadlines);
  assert.equal(state.tasks.sumi.status, "escalated_sar");
  assert.ok(state.events.some((e) => e.say?.includes("Search and rescue")));

  // Dimas sudah di titik kumpul tetapi belum dicek: setelah batas kuning ia naik ke atas.
  state = act(state, 50_000, { type: "claim", helperId: "sari", personId: "dimas" }, SECRET);
  state = act(state, 50_000, { type: "pickup", helperId: "sari", personId: "dimas", code: houseCode("B") }, SECRET);
  state = act(state, 50_000, { type: "arrive", helperId: "sari", personId: "dimas", code: shelterCode(50_000, SECRET) }, SECRET);
  assert.notEqual(rank(state, 60_000)[0].person.id, "dimas");
  assert.equal(rank(state, 50_000 + CONFIG.yellowLimitS * 1000 + 1)[0].person.id, "dimas");
});

test("kode titik kumpul berganti tiap 60 detik, kode sebelumnya masih diterima sebentar", () => {
  const t = 1_000_000_000;
  const now = shelterCode(t, SECRET);
  assert.equal(now.length, 6);
  assert.notEqual(shelterCode(t + 60_000, SECRET), now);
  assert.ok(checkShelterCode(now, t + 60_000, SECRET));
  assert.ok(!checkShelterCode(now, t + 120_000, SECRET));
  assert.ok(checkShelterCode(`FP-SHELTER-${now.toLowerCase()}`, t, SECRET));
});
