// Hitungan air untuk model 3D maket. Fungsi murni, diuji di maket.test.mjs.
// Tinggi lantai sama dengan data demo /jemput (cm dari dasar saluran).

export const HOUSES = [
  { id: "A", floorCm: 8, who: "Nenek Sumi" },
  { id: "B", floorCm: 11, who: "Bu Rina & Dimas" },
  { id: "C", floorCm: 16, who: "Pak Darto" },
];

/** level=1 pada URL = tinggi air ini; sedikit di atas lantai C sehingga air meluap. */
export const MAX_CM = 17.5;
/** Di atas ini air keluar lewat leher saluran ke galon penampung. */
export const SPILL_CM = 16;
/** Naik otomatis mencapai rumah C dalam sekian detik. */
export const SECONDS_TO_C = 40;

export const CM_PER_SECOND = HOUSES[2].floorCm / SECONDS_TO_C;

/** Tinggi air (cm) setelah t detik naik otomatis. */
export const autoCm = (t) => Math.min(MAX_CM, Math.max(0, t * CM_PER_SECOND));

/** Rumah yang lantainya sudah tersentuh air. */
export const floodedIds = (cm) => HOUSES.filter((h) => cm >= h.floorCm - 1e-6).map((h) => h.id);

/** Isi galon penampung 0..1: bertambah selama air meluap. */
export const overflowFill = (secondsSpilling) => Math.min(1, Math.max(0, secondsSpilling / 20));

/** Parameter URL: level (0..1), auto=1, rekam=1, label=0. */
export function parseParams(params) {
  const one = (v) => (Array.isArray(v) ? v[0] : v);
  const rawLevel = one(params.level);
  const level = rawLevel === undefined || rawLevel === "" ? NaN : Number(rawLevel);
  const fixedCm = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) * MAX_CM : null;
  const record = one(params.rekam) === "1";
  return {
    fixedCm,
    // Mode rekam tanpa level langsung berjalan.
    auto: fixedCm === null && (one(params.auto) === "1" || record),
    record,
    labels: one(params.label) !== "0",
  };
}
