"use client";

import { useEffect, useRef, useState } from "react";
import { LEVELS, noData } from "@/lib/levels";
import type { Alert, Cause, Site } from "@/lib/types";

const cm = (value: number) => value.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "40 detik" atau "3 menit". */
const duration = (seconds: number) => (seconds < 90 ? `${seconds} detik` : `${Math.round(seconds / 60)} menit`);

const WHY: Record<Cause, string> = {
  normal: "Air mengalir lancar.",
  high_flow: "Air tinggi di kedua sisi, kemungkinan hujan.",
  blockage: "Ada yang menahan air di antara dua sensor.",
};

/** Angka bergeser halus menuju nilai baru. */
function useSmooth(target: number) {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 900);
      current.current = from + (target - from) * (1 - (1 - t) ** 3);
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

function Water({ left, width, height, label, value, big }: { left: string; width: string; height: number; label: string; value: number; big?: boolean }) {
  const shown = useSmooth(value);
  return (
    <>
      <div className="absolute bottom-0 transition-[height] duration-1000 ease-out" style={{ left, width, height: `${height}%` }}>
        <div className="absolute inset-x-0 -top-3 h-3.5 overflow-hidden">
          <svg viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true" className="wave h-full w-[200%]">
            <path d="M0 6Q15 0 30 6T60 6T90 6T120 6V12H0Z" fill="#1a97dc" />
          </svg>
        </div>
        <div className="size-full bg-accent" />
      </div>
      <p className="absolute transition-[bottom] duration-1000 ease-out" style={{ left: `calc(${left} + 4%)`, bottom: `calc(${height}% + 18px)` }}>
        <span className="block text-sm font-semibold text-muted">{label}</span>
        <span className={`block font-extrabold leading-none tracking-tighter text-dark tabular-nums ${big ? "text-6xl sm:text-8xl" : "text-4xl sm:text-5xl"}`}>
          {cm(shown)}
          <span className="ml-1 text-lg font-bold">cm</span>
        </span>
      </p>
    </>
  );
}

/** Bagian utama beranda: status titik dan penampang salurannya, selebar layar. */
export default function DrainHero({ site, alert, state, online }: { site: Site; alert?: Alert; state: string; online: boolean }) {
  const empty = noData(site);
  const level = site.status;
  const reading = site.reading;
  const full = reading ? Math.max(reading.limit * 1.6, reading.h1 * 1.5, reading.h2 * 1.5, 1) : 1;
  const percent = (value: number) => (Math.max(0, value) / full) * 100;
  const why = empty ? "Alat belum mengirim data." : alert ? WHY[alert.cause] : level === "green" ? WHY.normal : LEVELS[level].headline;
  const onColor = level === "red" ? "text-white" : "text-dark";

  return (
    <section aria-live="polite" className="bleed relative overflow-hidden bg-tint">
      {/* Latar status mengikuti tinggi teksnya, jadi tulisan tidak pernah keluar dari warnanya. */}
      <div className="relative">
        {level === "red" && <div className="absolute inset-y-0 left-0 w-[96%] bg-level-red [clip-path:polygon(0_0,100%_0,88%_100%,0_92%)] sm:w-[78%]" />}
        {level === "yellow" && <div className="absolute inset-0 bg-level-yellow [clip-path:polygon(0_0,100%_0,100%_70%,0_100%)]" />}
        <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10">
          <h1 className={`text-6xl font-extrabold leading-[0.95] tracking-tighter sm:text-8xl ${onColor}`}>
            {empty ? "Belum ada data" : LEVELS[level].label}
          </h1>
          <p className={`mt-3 max-w-[17rem] text-lg font-semibold sm:max-w-md sm:text-xl ${onColor}`}>{why}</p>
          <p className={`mt-1 max-w-[17rem] text-sm sm:max-w-md ${onColor}`}>
            {site.name} · {state}
          </p>
          {online && reading?.etaSeconds != null && (
            <p className={`mt-4 text-2xl font-extrabold tracking-tight sm:text-4xl ${onColor}`}>
              Perkiraan penuh ± {duration(reading.etaSeconds)} lagi
            </p>
          )}
        </div>
      </div>

      <div className="relative mx-auto max-w-6xl px-4">
        <div
          role="img"
          aria-label={reading ? `Air hulu ${cm(reading.h1)} cm, hilir ${cm(reading.h2)} cm, batas ${cm(reading.limit)} cm` : "Saluran, belum ada data air"}
          className={`relative mt-8 ${reading ? "h-72 sm:h-80" : "h-16"}`}
        >
          {reading && (
            <>
              <Water left="0%" width="58%" height={percent(reading.h1)} label="Hulu" value={reading.h1} big />
              <Water left="60%" width="40%" height={percent(reading.h2)} label="Hilir" value={reading.h2} />
              <div className="absolute bottom-0 left-[58%] w-[2%] rounded-t-full bg-dark transition-[height] duration-1000" style={{ height: `${percent(reading.limit * 0.7)}%` }} />
              <div className="absolute inset-x-0 border-t-2 border-dashed border-level-red" style={{ bottom: `${percent(reading.limit)}%` }}>
                <span className="absolute right-0 -top-6 text-sm font-bold text-level-red">batas {cm(reading.limit)} cm</span>
              </div>
            </>
          )}
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-dark" />
        </div>
      </div>
    </section>
  );
}
