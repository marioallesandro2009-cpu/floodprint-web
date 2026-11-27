"use client";

import Link from "next/link";
import { useAlert, useAlerts } from "@/lib/data";
import { CAUSES, LEVELS, formatTime } from "@/lib/levels";
import LevelBadge from "./LevelBadge";
import WaterLevelChart from "./WaterLevelChart";

export default function AlertDetail({ id }: { id: string }) {
  const { data: alert, loading, error } = useAlert(id);
  const { data: all } = useAlerts();

  if (loading) return <p className="card">Memuat detail peringatan…</p>;
  if (error) return <p className="card text-level-red">{error}</p>;
  if (!alert) {
    return (
      <div className="card">
        <h1 className="text-xl font-bold text-ink">Peringatan tidak ditemukan</h1>
        <Link href="/peringatan" className="mt-2 inline-block font-semibold text-ink underline">
          Lihat semua peringatan
        </Link>
      </div>
    );
  }

  const level = LEVELS[alert.level];
  const history = [alert, ...(all ?? []).filter((a) => a.siteId === alert.siteId && a.id !== alert.id)];
  const facts = [
    ["Waktu", formatTime(alert.createdAt)],
    ["Penyebab", CAUSES[alert.cause]],
    ["Ketinggian air", `${alert.waterLevelCm} cm`],
    ["Batas", `${alert.limitCm} cm`],
    ["Menit sampai meluap", alert.minutesToOverflow === null ? "-" : `${alert.minutesToOverflow} menit`],
    ["Status", alert.resolvedAt === null ? "Masih berlangsung" : `Selesai ${formatTime(alert.resolvedAt)}`],
  ];

  return (
    <div className="space-y-4">
      <Link href="/peringatan" className="text-sm font-semibold text-ink underline">
        ← Semua peringatan
      </Link>
      <div className={`card border-t-8 ${level.border}`}>
        <LevelBadge level={alert.level} />
        <h1 className="mt-2 text-2xl font-extrabold text-ink">{alert.siteName}</h1>
        <p className="mt-2 leading-7">{alert.message}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {facts.map(([term, value]) => (
            <div key={term} className="rounded-xl bg-tint p-3">
              <dt className="text-sm text-ink/80">{term}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <section className="card">
        <h2 className="mb-3 text-lg font-bold text-ink">Riwayat ketinggian air di titik ini</h2>
        <WaterLevelChart history={history} currentId={alert.id} />
      </section>
      <section className="card">
        <h2 className={`text-xl font-bold ${level.text}`}>Saran tindakan: {level.label}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-7">
          {level.advice.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Link href="/edukasi/sebelum-saat-sesudah-banjir" className="mt-3 inline-block font-semibold text-ink underline">
          Panduan lengkap menghadapi banjir
        </Link>
      </section>
    </div>
  );
}
