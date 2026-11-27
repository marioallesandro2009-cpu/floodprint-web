import { formatTime } from "@/lib/levels";
import type { Alert } from "@/lib/types";

const W = 320;
const H = 180;
const PAD = 28;
const COLORS = { green: "#2E7D32", yellow: "#B77B00", red: "#C62828" };

/** Grafik ketinggian air dari riwayat peringatan satu titik; titik yang disorot diberi cincin. */
export default function WaterLevelChart({ history, currentId }: { history: Alert[]; currentId: string }) {
  const points = history
    .filter((a) => a.createdAt !== null)
    .sort((a, b) => a.createdAt! - b.createdAt!);
  if (!points.length) return <p>Belum ada data untuk digambar.</p>;

  const limit = Math.max(...points.map((p) => p.limitCm));
  const top = Math.max(limit, ...points.map((p) => p.waterLevelCm), 1) * 1.15;
  const x = (i: number) => (points.length === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (points.length - 1));
  const y = (cm: number) => H - PAD - (cm / top) * (H - PAD * 2);

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Ketinggian air: ${points.map((p) => `${p.waterLevelCm} cm`).join(", ")}. Batas ${limit} cm.`}
      >
        <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="#0B5AA8" strokeOpacity="0.3" />
        <line x1={PAD} x2={W - PAD} y1={y(limit)} y2={y(limit)} stroke={COLORS.red} strokeDasharray="5 4" />
        <text x={PAD} y={y(limit) - 4} fontSize="10" fill={COLORS.red}>
          Batas {limit} cm
        </text>
        <polyline
          fill="none"
          stroke="#0B5AA8"
          strokeWidth="2.5"
          points={points.map((p, i) => `${x(i)},${y(p.waterLevelCm)}`).join(" ")}
        />
        {points.map((p, i) => (
          <g key={p.id}>
            {p.id === currentId && <circle cx={x(i)} cy={y(p.waterLevelCm)} r="8" fill="none" stroke="#0B5AA8" strokeWidth="2" />}
            <circle cx={x(i)} cy={y(p.waterLevelCm)} r="4.5" fill={COLORS[p.level]}>
              <title>{`${p.waterLevelCm} cm, ${formatTime(p.createdAt)}`}</title>
            </circle>
            <text x={x(i)} y={y(p.waterLevelCm) + 18} fontSize="10" textAnchor="middle" fill="#0d2138">
              {p.waterLevelCm}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="text-sm text-ink/80">
        Ketinggian air (cm) dari terlama (kiri) ke terbaru (kanan). Lingkaran menandai peringatan ini.
      </figcaption>
    </figure>
  );
}
