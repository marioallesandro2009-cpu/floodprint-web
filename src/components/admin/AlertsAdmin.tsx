"use client";

import { useState } from "react";
import { removeDoc, saveDoc, useAlerts, useSites, useSyncSite } from "@/lib/data";
import { CAUSES, LEVELS, formatTime } from "@/lib/levels";
import type { Alert, Cause, Level } from "@/lib/types";
import LevelBadge from "@/components/LevelBadge";
import Crud, { type Values } from "./Crud";
import { fromLocalInput, toLocalInput } from "./time";

/** Halaman data peringatan: ringkasan angka, saringan, dan CRUD lengkap. */
export default function AlertsAdmin() {
  const { data, loading, error } = useAlerts();
  const { data: sites } = useSites();
  const syncSite = useSyncSite();
  const [filter, setFilter] = useState<Level | "all" | "open">("all");

  const all = data ?? [];
  const open = all.filter((a) => a.resolvedAt === null && a.level !== "green");
  const shown = filter === "all" ? all : filter === "open" ? open : all.filter((a) => a.level === filter);
  const stats = [
    ["Total data", all.length],
    ["Masih aktif", open.length],
    ["Bahaya", all.filter((a) => a.level === "red").length],
    ["Waspada", all.filter((a) => a.level === "yellow").length],
  ];

  const valuesFor = (id: string | null): Values => {
    const a = all.find((item) => item.id === id);
    return {
      siteId: a?.siteId ?? sites?.[0]?.id ?? "",
      level: a?.level ?? "yellow",
      cause: a?.cause ?? "blockage",
      waterLevelCm: String(a?.waterLevelCm ?? ""),
      limitCm: String(a?.limitCm ?? ""),
      minutesToOverflow: String(a?.minutesToOverflow ?? ""),
      createdAt: toLocalInput(a ? a.createdAt : Date.now()),
      resolved: a?.resolvedAt ? "1" : "",
      message: a?.message ?? "",
    };
  };

  const save = async (id: string | null, v: Values) => {
    const old = all.find((item) => item.id === id);
    const site = sites?.find((item) => item.id === v.siteId);
    if (!site) throw new Error("Pilih titik dulu. Tambahkan di tab Titik bila belum ada.");
    const next: Omit<Alert, "id"> = {
      siteId: site.id,
      siteName: site.name,
      level: v.level as Level,
      cause: v.cause as Cause,
      waterLevelCm: Number(v.waterLevelCm),
      limitCm: Number(v.limitCm),
      minutesToOverflow: v.minutesToOverflow === "" ? null : Number(v.minutesToOverflow),
      message: v.message,
      createdAt: fromLocalInput(v.createdAt) ?? Date.now(),
      resolvedAt: v.resolved ? (old?.resolvedAt ?? Date.now()) : null,
    };
    const key = await saveDoc("alerts", id, next);
    await syncSite(site.id, { id: key, ...next }, key);
    if (old && old.siteId !== site.id) await syncSite(old.siteId, null, key);
  };

  const remove = async (id: string) => {
    const old = all.find((item) => item.id === id);
    await removeDoc("alerts", id);
    if (old) await syncSite(old.siteId, null, id);
  };

  return (
    <div className="space-y-4">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <li key={label} className="card">
            <p className="text-sm text-muted">{label}</p>
            <p className="text-3xl font-bold text-primary">{value}</p>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 overflow-x-auto">
        {(["all", "open", "red", "yellow", "green"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`chip ${filter === key ? "bg-primary text-white" : "bg-tint text-primary"}`}
          >
            {key === "all" ? "Semua" : key === "open" ? "Aktif" : LEVELS[key].label}
          </button>
        ))}
      </div>
      <Crud
        heading="Data peringatan"
        loading={loading}
        error={error}
        empty="Belum ada data peringatan."
        fields={[
          {
            key: "siteId",
            label: "Titik",
            type: "select",
            options: (sites ?? []).map((s) => ({ value: s.id, label: s.name })),
          },
          {
            key: "level",
            label: "Level",
            type: "select",
            options: (["green", "yellow", "red"] as const).map((l) => ({ value: l, label: LEVELS[l].label })),
          },
          {
            key: "cause",
            label: "Penyebab",
            type: "select",
            options: Object.entries(CAUSES).map(([value, label]) => ({ value, label })),
          },
          { key: "waterLevelCm", label: "Tinggi air (cm)", type: "number", required: true },
          { key: "limitCm", label: "Batas (cm)", type: "number", required: true },
          { key: "minutesToOverflow", label: "Menit sampai meluap (boleh kosong)", type: "number" },
          { key: "createdAt", label: "Waktu", type: "datetime-local", required: true },
          { key: "resolved", label: "Sudah selesai", type: "checkbox" },
          { key: "message", label: "Pesan", type: "textarea", required: true },
        ]}
        rows={shown.map((a) => ({
          id: a.id,
          title: a.siteName,
          detail: `${CAUSES[a.cause]} · air ${a.waterLevelCm}/${a.limitCm} cm · ${formatTime(a.createdAt)} · ${
            a.resolvedAt === null ? "aktif" : "selesai"
          }`,
          badge: <LevelBadge level={a.level} />,
        }))}
        valuesFor={valuesFor}
        onSave={save}
        onDelete={remove}
      />
    </div>
  );
}
