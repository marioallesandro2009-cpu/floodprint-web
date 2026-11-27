"use client";

import { useState } from "react";
import type { Values } from "./Crud";

/** Alamat dari koordinat lewat Nominatim (OpenStreetMap). Hanya dipanggil saat tombol ditekan. */
async function addressOf(lat: number, lng: number): Promise<string> {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&lat=${lat}&lon=${lng}`,
  );
  if (!response.ok) throw new Error();
  return ((await response.json()) as { display_name?: string }).display_name ?? "";
}

/** ESP32 tidak punya GPS: posisi diambil dari HP/laptop admin yang berada di samping alat. */
export default function LocateButton({ onFill }: { onFill: (patch: Values) => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) return setMessage("Perangkat ini tidak mendukung lokasi.");
    setBusy(true);
    setMessage("Mencari lokasi…");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const lat = coords.latitude.toFixed(6);
        const lng = coords.longitude.toFixed(6);
        const accuracy = `Ketelitian sekitar ${Math.round(coords.accuracy)} meter.`;
        onFill({ lat, lng });
        try {
          onFill({ address: await addressOf(Number(lat), Number(lng)) });
          setMessage(`${accuracy} Periksa alamatnya, lalu Simpan.`);
        } catch {
          setMessage(`${accuracy} Alamat tidak bisa dimuat, isi manual.`);
        }
        setBusy(false);
      },
      (error) => {
        setBusy(false);
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Izinkan lokasi untuk situs ini di browser."
            : "Lokasi tidak ditemukan. Nyalakan GPS atau lokasi Windows, lalu coba lagi.",
        );
      },
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  };

  return (
    <div className="sm:col-span-2">
      <button type="button" className="btn-soft" disabled={busy} onClick={locate}>
        Ambil lokasi GPS perangkat ini
      </button>
      <p className="mt-1 text-xs text-muted" aria-live="polite">
        {message || "Tekan saat HP atau laptop ini berada di dekat alat."}
      </p>
    </div>
  );
}
