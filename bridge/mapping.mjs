// Baris CSV firmware: ms,d1_cm,d2_cm,h1_cm,h2_cm,selisih_cm,ir,status
const LEVEL = { AMAN: "green", WASPADA: "yellow", BAHAYA: "red" };

// Sama dengan JARAK_BAHAYA_ON di firmware: jarak air ke sensor saat dianggap penuh.
const JARAK_BAHAYA_CM = 3.5;

const round = (x) => Math.round(x * 10) / 10;

/** Mengembalikan null untuk baris komentar, header, atau baris rusak. */
export function parseLine(line) {
  const cells = line.trim().split(",");
  if (cells.length !== 8 || !(cells[7] in LEVEL)) return null;
  const [, d1, d2, h1, h2, selisih, ir] = cells.map((c) => (c === "" ? NaN : Number(c)));
  return { d1, d2, h1, h2, selisih, ir: ir === 1, level: LEVEL[cells[7]] };
}

/** Pembacaan mentah untuk gambar penampang di web dan app. */
export function sample(reading) {
  const { waterLevelCm, limitCm } = describe(reading);
  return {
    h1: round(Math.max(0, Number.isFinite(reading.h1) ? reading.h1 : waterLevelCm)),
    h2: round(Math.max(0, Number.isFinite(reading.h2) ? reading.h2 : waterLevelCm)),
    limit: limitCm,
  };
}

/** Ukuran saluran tidak dikunci: batas dihitung dari kalibrasi alat (baseline = tinggi + jarak). */
export function describe({ d1, d2, h1, h2, selisih, ir, level }) {
  const heights = [h1, h2].filter(Number.isFinite);
  const water = heights.length ? Math.max(0, ...heights) : 0;
  const baselines = [d1 + h1, d2 + h2].filter(Number.isFinite);
  const limit = baselines.length ? Math.max(0, Math.min(...baselines) - JARAK_BAHAYA_CM) : 0;
  const cause = level === "green" ? "normal" : ir || selisih >= 1 ? "blockage" : "high_flow";
  const message = {
    green: "Aliran air kembali normal.",
    yellow:
      cause === "blockage"
        ? "Saluran terindikasi mulai tersumbat. Segera periksa titik ini."
        : "Air sedang tinggi. Pantau perkembangannya.",
    red:
      cause === "blockage"
        ? "Saluran tersumbat dan air hampir meluap. Bersihkan sekarang."
        : "Air hampir meluap. Amankan barang dan ikuti arahan petugas.",
  }[level];

  return { level, cause, waterLevelCm: round(water), limitCm: round(limit), minutesToOverflow: null, message };
}
