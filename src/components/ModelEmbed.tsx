"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const MODEL_URL = "https://floodprint.vercel.app";
const TIMEOUT_MS = 15_000;
const noop = () => () => {};

export default function ModelEmbed() {
  // iframe baru dipasang setelah hidrasi agar event onLoad tidak terlewat.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => setStatus((s) => (s === "loading" ? "failed" : s)), TIMEOUT_MS);
    // iframe tidak melaporkan error HTTP, jadi alamatnya dicek terpisah.
    fetch(MODEL_URL, { method: "HEAD", signal: controller.signal })
      .then((response) => {
        if (!response.ok) setStatus("failed");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("failed");
      });
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  return (
    <div>
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border border-tint bg-white sm:aspect-video">
        {status === "failed" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="font-semibold text-ink">Model 3D belum bisa dimuat.</p>
            <p className="text-sm">Periksa koneksi internet, atau buka langsung di tab baru.</p>
          </div>
        ) : (
          <>
            {status === "loading" && (
              <p className="absolute inset-0 flex items-center justify-center">Memuat model 3D…</p>
            )}
            {mounted && (
              <iframe
                src={MODEL_URL}
                title="Maket 3D prototipe FLOODPRINT"
                allow="fullscreen"
                onLoad={() => setStatus((s) => (s === "failed" ? s : "ready"))}
                className="relative h-full w-full border-0"
              />
            )}
          </>
        )}
      </div>
      <p className="mt-2 text-sm">
        <a href={MODEL_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline">
          Buka model 3D di tab baru
        </a>
      </p>
    </div>
  );
}
