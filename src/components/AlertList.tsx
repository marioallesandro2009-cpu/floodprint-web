"use client";

import { useState } from "react";
import { useAlerts } from "@/lib/data";
import { LEVELS } from "@/lib/levels";
import type { Level } from "@/lib/types";
import AlertCard from "./AlertCard";

export default function AlertList({ max }: { max?: number }) {
  const { data, loading, error } = useAlerts();
  const [filter, setFilter] = useState<Level | "all">("all");

  if (loading) return <p className="card">Memuat peringatan…</p>;
  if (error) return <p className="card text-level-red">{error}</p>;

  const items = (data ?? []).filter((a) => filter === "all" || a.level === filter);

  return (
    <div>
      {max === undefined && (
        <div className="mb-4 flex gap-2 overflow-x-auto">
          {(["all", "red", "yellow", "green"] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`chip ${filter === key ? "bg-primary text-white" : "bg-tint text-primary"}`}
            >
              {key === "all" ? "Semua" : LEVELS[key].label}
            </button>
          ))}
        </div>
      )}
      {!items.length && <p className="card">Belum ada peringatan.</p>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {items.slice(0, max).map((alert) => (
          <li key={alert.id}>
            <AlertCard alert={alert} />
          </li>
        ))}
      </ul>
    </div>
  );
}
