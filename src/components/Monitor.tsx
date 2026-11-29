"use client";

import { useCallback, useEffect, useState } from "react";
import { useOpenAlerts, useSites } from "@/lib/data";
import { LEVELS, formatTime, noData } from "@/lib/levels";
import type { Site } from "@/lib/types";
import DrainHero from "./DrainHero";
import SiteMap from "./SiteMap";
import Wave from "./Wave";

// Jembatan USB mengirim tiap 5 detik; lewat 20 detik tanpa data berarti terputus.
const STALE_MS = 20_000;

function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const isOnline = (site: Site, now: number) => !!site.readingAt && now - site.readingAt <= STALE_MS;

function link(site: Site, now: number) {
  if (!site.readingAt) return "Belum ada data alat";
  const age = Math.max(0, now - site.readingAt);
  if (age <= STALE_MS) return `Alat tersambung · ${Math.round(age / 1000)} detik lalu`;
  return `Alat terputus · data terakhir ${formatTime(site.readingAt)}`;
}

const dot = (site: Site) => (noData(site) ? "bg-neutral-400" : LEVELS[site.status].bg);

export default function Monitor() {
  const { data: sites, loading, error } = useSites();
  const alerts = useOpenAlerts();
  const [picked, setPicked] = useState("");
  const onSelect = useCallback((id: string) => setPicked(id), []);
  const now = useNow();

  if (loading) return <p className="py-10">Memuat pantauan…</p>;
  if (error) return <p className="py-10 text-level-red">{error}</p>;
  if (!sites?.length) return <p className="py-10">Belum ada titik pantau. Tambahkan di Admin.</p>;

  const ranked = [...sites].sort((a, b) => LEVELS[b.status].rank - LEVELS[a.status].rank);
  const site = sites.find((s) => s.id === picked) ?? ranked[0];

  return (
    <>
      <DrainHero site={site} alert={alerts.find((a) => a.siteId === site.id)} state={link(site, now)} online={isOnline(site, now)} />
      <Wave />

      <section aria-label="Titik pantau" className="mt-8 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="h-72 overflow-hidden rounded-3xl border border-line sm:h-96">
          {sites.some((s) => s.lat || s.lng) ? (
            <SiteMap sites={sites} selected={site.id} onSelect={onSelect} />
          ) : (
            <div className="grid size-full place-items-center bg-tint p-6 text-center">
              <div>
                <span className="drop-pin mx-auto mb-5 block size-10 bg-primary" aria-hidden="true" />
                <p className="text-lg font-bold text-dark">Lokasi titik belum diatur</p>
                <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Peta muncul setelah admin mengisi lokasi titik pantau di menu Admin, bagian Titik.</p>
              </div>
            </div>
          )}
        </div>
        <div className="rounded-3xl border border-line bg-white p-5">
          <p className="text-sm font-semibold text-muted">{sites.length} titik dipantau</p>
          <h2 className="mt-1 text-3xl font-extrabold leading-tight tracking-tight">{site.name}</h2>
          <p className="mt-1 text-muted">{site.address || "Lokasi belum diatur"}</p>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
            <span className={`size-3 rounded-full ${dot(site)}`} />
            {noData(site) ? "Belum ada data" : LEVELS[site.status].label}
          </p>
          {site.lat || site.lng ? (
            <a
              href={`https://www.openstreetmap.org/?mlat=${site.lat}&mlon=${site.lng}#map=18/${site.lat}/${site.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-sm font-semibold text-primary underline"
            >
              Buka di peta
            </a>
          ) : null}
          {ranked.length > 1 && (
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {ranked
                .filter((s) => s.id !== site.id)
                .map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setPicked(s.id)} className="flex w-full cursor-pointer items-center gap-3 py-2.5 text-left hover:text-primary">
                      <span className={`size-2.5 shrink-0 rounded-full ${dot(s)}`} />
                      <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
                      <span className="text-sm text-muted">{noData(s) ? "belum ada data" : LEVELS[s.status].label}</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
