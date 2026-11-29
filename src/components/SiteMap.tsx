"use client";

import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { LEVELS, noData } from "@/lib/levels";
import type { Level, Site } from "@/lib/types";

const COLORS: Record<Level, string> = { green: "#1f7a3d", yellow: "#f2ae00", red: "#c62828" };

export default function SiteMap({ sites, selected, onSelect }: { sites: Site[]; selected: string; onSelect: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<{ L: typeof import("leaflet"); map: LeafletMap; layer: LayerGroup } | null>(null);
  const fitted = useRef("");

  useEffect(() => {
    let dead = false;
    let created: LeafletMap | null = null;
    // Leaflet menyentuh window, jadi dimuat hanya di browser.
    // Dimuat baru setelah petanya hampir terlihat.
    const load = () => void import("leaflet").then((L) => {
      if (dead || !box.current) return;
      created = L.map(box.current, { scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView([-6.2, 106.8], 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        updateWhenIdle: true,
        keepBuffer: 1,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(created);
      setMap({ L, map: created, layer: L.layerGroup().addTo(created) });
    });
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      load();
    }, { rootMargin: "200px" });
    watcher.observe(box.current!);
    return () => {
      dead = true;
      watcher.disconnect();
      created?.remove();
      fitted.current = "";
    };
  }, []);

  useEffect(() => {
    if (!map) return;
    map.layer.clearLayers();
    // Titik tanpa lokasi tidak digambar, daripada ditaruh di tempat karangan.
    const located = sites.filter((s) => s.lat || s.lng);
    for (const site of located) {
      const active = site.id === selected;
      // Penanda berbentuk tetes air, seperti logo.
      const size = active ? 34 : 24;
      const color = noData(site) ? "#9aa5b1" : COLORS[site.status];
      map.L.marker([site.lat, site.lng], {
        icon: map.L.divIcon({
          className: "",
          html: `<div class="drop-pin" style="width:${size}px;height:${size}px;background:${color}"></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size],
        }),
      })
        // Teks dipasang lewat elemen, bukan HTML, karena nama titik diisi pengguna.
        .bindTooltip(Object.assign(document.createElement("span"), { textContent: `${site.name} · ${noData(site) ? "Belum ada data" : LEVELS[site.status].label}` }))
        .on("click", () => onSelect(site.id))
        .addTo(map.layer);
    }
    const places = located.map((s) => `${s.lat},${s.lng}`).join("|");
    if (located.length && places !== fitted.current) {
      fitted.current = places;
      map.map.fitBounds(located.map((s) => [s.lat, s.lng] as [number, number]), { padding: [40, 40], maxZoom: 16 });
    }
  }, [map, sites, selected, onSelect]);

  return <div ref={box} role="application" aria-label="Peta titik pantau" className="size-full bg-tint" />;
}
