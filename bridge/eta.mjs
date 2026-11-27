// Perkiraan detik sampai air mencapai batas, dari laju kenaikan (regresi linear).
const WINDOW_MS = 10_000; // data 10 detik terakhir
const MIN_SPAN_MS = 4_000; // minimal 4 detik data sebelum berani menebak
const MIN_RATE = 0.03; // cm/detik; di bawah ini dianggap tidak naik (derau sensor)

export function createEta() {
  let points = [];
  /** @returns detik sampai batas, atau null bila air tidak sedang naik. */
  return function add(time, water, limit) {
    points = [...points, { t: time, y: water }].filter((p) => time - p.t <= WINDOW_MS);
    if (points.length < 4 || time - points[0].t < MIN_SPAN_MS || limit <= 0) return null;
    const n = points.length;
    const mt = points.reduce((s, p) => s + p.t, 0) / n;
    const my = points.reduce((s, p) => s + p.y, 0) / n;
    const top = points.reduce((s, p) => s + (p.t - mt) * (p.y - my), 0);
    const bottom = points.reduce((s, p) => s + (p.t - mt) ** 2, 0);
    const rate = (top / bottom) * 1000; // cm per detik
    if (rate < MIN_RATE) return null;
    return Math.max(0, Math.round((limit - water) / rate));
  };
}
