"use client";

import Link from "next/link";
import { useState } from "react";
import { useOpenAlerts } from "@/lib/data";
import { CAUSES, LEVELS, formatTime } from "@/lib/levels";

/** Lonceng di bilah menu: jumlah peringatan aktif dan daftarnya. */
export default function AlertBell() {
  const alerts = useOpenAlerts();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Notifikasi peringatan: ${alerts.length} aktif`}
        onClick={() => setOpen(!open)}
        className="relative cursor-pointer rounded-full p-2 hover:bg-tint"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9M10 21h4" />
        </svg>
        {alerts.length > 0 && (
          <span className="absolute right-0 top-0 min-w-5 rounded-full bg-level-red px-1 text-center text-xs font-bold leading-5 text-white ring-2 ring-white">
            {alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 max-h-96 w-[min(20rem,85vw)] overflow-y-auto rounded-2xl border border-line bg-white text-ink shadow-xl">
          {!alerts.length && <p className="p-4">Tidak ada peringatan aktif.</p>}
          {alerts.map((alert) => (
            <Link
              key={alert.id}
              href={`/alert/${alert.id}`}
              onClick={() => setOpen(false)}
              className={`block border-b border-l-4 border-b-neutral-200 p-3 hover:bg-tint ${LEVELS[alert.level].border}`}
            >
              <span className="block font-bold">
                {LEVELS[alert.level].label} · {alert.siteName}
              </span>
              <span className="block text-sm text-muted">
                {CAUSES[alert.cause]} · {formatTime(alert.createdAt)}
              </span>
            </Link>
          ))}
          <Link href="/peringatan" onClick={() => setOpen(false)} className="block p-3 text-center font-semibold text-primary">
            Semua peringatan
          </Link>
        </div>
      )}
    </div>
  );
}
