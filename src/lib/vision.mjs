// Membaca tinggi air dan benda asing dari gambar kamera. Fungsi murni, diuji di vision.test.mjs.
// Ambang status sama dengan firmware ESP32 dan bridge/mapping.mjs.

/** @typedef {{x:number,y:number,w:number,h:number}} Box */
/** @typedef {{data:Uint8ClampedArray,width:number,height:number}} Frame */

export function hsv(r, g, b) {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: max ? d / max : 0, v: max / 255 };
}

/** Warna air: rona dekat contoh, cukup pekat, tidak gelap total. */
export function waterMatcher(sample, tolerance) {
  return (r, g, b) => {
    const c = hsv(r, g, b);
    const diff = Math.abs(c.h - sample.h);
    return Math.min(diff, 360 - diff) <= tolerance && c.s >= sample.s * 0.4 && c.v >= 0.12;
  };
}

/** Bagian tinggi kotak (0..1) yang terisi air, dihitung dari dasar kotak ke atas. */
export function waterFill(frame, box, isWater) {
  const maxGap = Math.max(2, Math.round(box.h * 0.04)); // pantulan tipis boleh memutus sedikit
  let filled = 0;
  let gap = 0;
  for (let row = 0; row < box.h; row++) {
    const y = box.y + box.h - 1 - row;
    let hit = 0;
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = (y * frame.width + x) * 4;
      if (isWater(frame.data[i], frame.data[i + 1], frame.data[i + 2])) hit++;
    }
    if (hit >= box.w / 2) {
      filled = row + 1;
      gap = 0;
    } else if (++gap > maxGap) break;
  }
  return filled / box.h;
}

/** Bagian kotak (0..1) yang berbeda dari gambar saluran kosong dan bukan air: sampah atau penghalang. */
export function foreignShare(frame, empty, box, isWater, threshold = 70) {
  let hit = 0;
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = (y * frame.width + x) * 4;
      const [r, g, b] = [frame.data[i], frame.data[i + 1], frame.data[i + 2]];
      const diff = Math.abs(r - empty.data[i]) + Math.abs(g - empty.data[i + 1]) + Math.abs(b - empty.data[i + 2]);
      if (diff > threshold && !isWater(r, g, b)) hit++;
    }
  }
  return hit / (box.w * box.h);
}

/** Rata-rata terang (0..255); dipakai untuk menolak gambar gelap atau lensa tertutup. */
export function brightness(frame) {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < frame.data.length; i += 64) {
    sum += (frame.data[i] + frame.data[i + 1] + frame.data[i + 2]) / 3;
    n++;
  }
  return n ? sum / n : 0;
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

const round = (x) => Math.round(x * 10) / 10;

const MESSAGES = {
  green: { normal: "Aliran air kembali normal." },
  yellow: {
    blockage: "Saluran terindikasi mulai tersumbat. Segera periksa titik ini.",
    high_flow: "Air sedang tinggi. Pantau perkembangannya.",
  },
  red: {
    blockage: "Saluran tersumbat dan air hampir meluap. Bersihkan sekarang.",
    high_flow: "Air hampir meluap. Amankan barang dan ikuti arahan petugas.",
  },
};

/** h1 = hulu, h2 = hilir (cm); limit = tinggi saat dianggap penuh. */
export function assess({ h1, h2, limit, object }) {
  const gap = h1 - h2;
  const water = Math.max(h1, h2);
  const level =
    gap >= 2.5 || water >= limit ? "red" : object || gap >= 1 || water >= limit - 1.5 ? "yellow" : "green";
  const cause = level === "green" ? "normal" : object || gap >= 1 ? "blockage" : "high_flow";
  return { level, cause, waterLevelCm: round(water), limitCm: round(limit), message: MESSAGES[level][cause] };
}

const RANK = { green: 0, yellow: 1, red: 2 };

/** Naik seketika; turun hanya setelah bertahan holdMs agar status tidak berkedip. */
export function createHold(holdMs = 3000) {
  let current = null;
  let lowerSince = null;
  return (time, next) => {
    if (!current || RANK[next.level] >= RANK[current.level]) {
      current = next;
      lowerSince = null;
    } else {
      lowerSince ??= time;
      if (time - lowerSince >= holdMs) {
        current = next;
        lowerSince = null;
      }
    }
    // Level tetap, tetapi angka air selalu yang terbaru.
    return { ...current, waterLevelCm: next.waterLevelCm };
  };
}

/** Perkiraan detik sampai batas dari laju naik (regresi linear 10 detik). Sama dengan bridge/eta.mjs. */
export function createEta() {
  let points = [];
  return (time, water, limit) => {
    points = [...points, { t: time, y: water }].filter((p) => time - p.t <= 10_000);
    if (points.length < 4 || time - points[0].t < 4_000 || limit <= 0) return null;
    const n = points.length;
    const mt = points.reduce((s, p) => s + p.t, 0) / n;
    const my = points.reduce((s, p) => s + p.y, 0) / n;
    const top = points.reduce((s, p) => s + (p.t - mt) * (p.y - my), 0);
    const bottom = points.reduce((s, p) => s + (p.t - mt) ** 2, 0);
    const rate = (top / bottom) * 1000;
    if (rate < 0.03) return null;
    return Math.max(0, Math.round((limit - water) / rate));
  };
}
