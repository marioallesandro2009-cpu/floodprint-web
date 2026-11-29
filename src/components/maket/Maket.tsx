"use client";

// Model 3D maket tiga galon. Teks di model berbahasa Inggris karena dipakai di video lomba.
import { useCallback, useEffect, useRef, useState } from "react";
import { HOUSES, MAX_CM, SPILL_CM, autoCm, floodedIds, parseParams, CM_PER_SECOND } from "@/lib/maket.mjs";
import type { CameraName } from "./scene";

const CAMERAS: { name: CameraName; label: string }[] = [
  { name: "wide", label: "1 Wide" },
  { name: "side", label: "2 Side" },
  { name: "top", label: "3 Top" },
];
// Di tampak atas rumah dan papan duga bertumpuk, jadi labelnya disembunyikan.
const HIDDEN_ON_TOP = new Set(["A", "B", "C", "pipe", "gauge"]);

type Params = ReturnType<typeof parseParams>;

export default function Maket({ params = parseParams({}) }: { params?: Params }) {
  const { fixedCm, auto, record } = params;
  const [camera, setCamera] = useState<CameraName>("wide");
  const [playing, setPlaying] = useState(auto);
  const [labels, setLabels] = useState(params.labels);
  const [shown, setShown] = useState(fixedCm ?? (auto ? 0 : 4));
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const frameBox = useRef<HTMLDivElement>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  // Nilai yang dibaca loop gambar tanpa membuat ulang adegan.
  const live = useRef({ cm: fixedCm ?? (auto ? 0 : 4), playing: auto, camera: "wide" as CameraName, spill: 0 });

  useEffect(() => {
    live.current.playing = playing;
  }, [playing]);
  useEffect(() => {
    live.current.camera = camera;
  }, [camera]);

  const restart = useCallback(() => {
    live.current.cm = 0;
    live.current.spill = 0;
    setPlaying(true);
  }, []);
  const toggle = useCallback(() => {
    // Menekan Play saat air sudah penuh memulai dari awal.
    if (!live.current.playing && live.current.cm >= MAX_CM) restart();
    else setPlaying((v) => !v);
  }, [restart]);
  function setLevel(cm: number) {
    setPlaying(false);
    live.current.cm = cm;
    live.current.spill = cm > SPILL_CM ? 20 : 0;
    setShown(cm);
  }

  useEffect(() => {
    let stopped = false;
    let frame = 0;
    let cleanup = () => {};
    const target = canvas.current!;

    // Model 3D berat: dibuat saat pertama terlihat dan tidak digambar selagi di luar layar.
    let visible = record;
    let begun = false;
    const start = () => void import("./scene").then(({ createScene, LABELS }) => {
      if (stopped) return;
      let model: ReturnType<typeof createScene>;
      try {
        model = createScene(target, { interactive: !record });
      } catch {
        setFailed(true);
        return;
      }
      const resize = () => model.resize(target.clientWidth, target.clientHeight);
      const observer = new ResizeObserver(resize);
      observer.observe(target);
      resize();
      let view: CameraName = "wide";
      let last = performance.now();
      let clock = 0;
      let spoken = -1;
      if (live.current.cm > SPILL_CM) live.current.spill = 20;

      const loop = (now: number) => {
        // Dibatasi 1 detik saja: 40 detik tetap 40 detik walau gambar tersendat.
        const dt = Math.min(1, (now - last) / 1000);
        last = now;
        const state = live.current;
        if (!visible) {
          frame = requestAnimationFrame(loop);
          return;
        }
        const paused = record && !state.playing && fixedCm === null;
        if (!paused) clock += dt;
        if (state.playing) {
          state.cm = autoCm(state.cm / CM_PER_SECOND + dt);
          if (state.cm > SPILL_CM) state.spill += dt;
        }
        if (view !== state.camera) {
          view = state.camera;
          model.setView(view);
        }
        model.update(state.cm, clock, state.spill);
        model.render();
        for (const node of layer.current?.children ?? []) {
          const el = node as HTMLElement;
          const label = LABELS.find((l) => l.id === el.dataset.id);
          if (!label) continue;
          const p = model.project(label.at);
          const hide = !p.visible || (view === "top" && HIDDEN_ON_TOP.has(label.id));
          el.style.display = hide ? "none" : "";
          el.style.left = `${p.x}%`;
          el.style.top = `${p.y}%`;
          el.dataset.flooded = String(floodedIds(state.cm).includes(label.id));
        }
        const rounded = Math.round(state.cm * 10) / 10;
        if (rounded !== spoken) {
          spoken = rounded;
          setShown(rounded);
        }
        if (state.playing && state.cm >= MAX_CM && state.spill > 20) setPlaying(false);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      cleanup = () => {
        observer.disconnect();
        model.dispose();
      };
    });

    const watcher = new IntersectionObserver(([entry]) => {
      visible = record || entry.isIntersecting;
      if (visible && !begun) {
        begun = true;
        start();
      }
    }, { rootMargin: "150px" });
    watcher.observe(target);

    return () => {
      stopped = true;
      watcher.disconnect();
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, [record, fixedCm]);

  // Layar penuh: lapisan penutup (jalan di semua HP), ditambah mode layar penuh browser bila tersedia.
  function toggleFull() {
    const next = !full;
    setFull(next);
    if (next) void frameBox.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen();
  }
  useEffect(() => {
    if (!full) return;
    const leave = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFull(false);
    };
    document.addEventListener("fullscreenchange", leave);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("fullscreenchange", leave);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [full]);

  // Pintasan keyboard hanya di mode rekam, supaya tidak mengganggu halaman biasa.
  useEffect(() => {
    if (!record) return;
    const onKey = (event: KeyboardEvent) => {
      const index = ["1", "2", "3"].indexOf(event.key);
      if (index >= 0) setCamera(CAMERAS[index].name);
      else if (event.code === "Space") {
        event.preventDefault();
        toggle();
      } else if (event.key.toLowerCase() === "r") restart();
      else if (event.key.toLowerCase() === "l") setLabels((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [record, toggle, restart]);

  // Daftar label disalin di sini agar three.js baru dimuat saat adegan dibuat.
  const names = [
    ["reservoir", "Reservoir (inverted gallon)"],
    ["pipe", "Outlet pipe"],
    ["channel", "Channel (gallon cut lengthwise)"],
    ["basin", "Overflow basin"],
    ["phone", "Phone as CCTV"],
    ["gauge", "Water gauge (cm)"],
    ...HOUSES.map((h) => [h.id, `House ${h.id}\n${h.who}`]),
  ];

  const stage = (
    <div className={`relative aspect-video overflow-hidden bg-[#eef6fc] ${record ? "w-[min(100vw,177.78vh)]" : full ? "w-[min(100%,calc((100dvh-11rem)*1.7778))] shrink-0 landscape:w-[min(100%,calc((100dvh-6rem)*1.7778))]" : "w-full rounded-2xl border border-line"}`}>
      <canvas ref={canvas} aria-label="3D model of the three-gallon maquette" className="absolute inset-0 h-full w-full touch-pan-y" />
      <div ref={layer} className={`pointer-events-none absolute inset-0 ${labels ? "" : "hidden"}`} style={{ containerType: "inline-size" }}>
        {names.map(([id, text]) => (
          <span
            key={id}
            data-id={id}
            style={{ display: "none", fontSize: "max(9px, 1.15cqw)" }}
            data-small={/^[ABC]$/.test(id) ? "house" : "part"}
            className="data-[small=part]:@max-lg:hidden absolute -translate-x-1/2 -translate-y-1/2 whitespace-pre rounded-xl text-center leading-tight bg-white/95 px-[0.7em] py-[0.15em] font-bold text-dark shadow-sm data-[flooded=true]:bg-level-red data-[flooded=true]:text-white"
          >
            {/^[ABC]$/.test(id) ? (
              <>
                <span className="@max-lg:hidden">{text}</span>
                <span className="hidden @max-lg:inline">{id}</span>
              </>
            ) : (
              text
            )}
          </span>
        ))}
      </div>
      {labels && (
        <p className="pointer-events-none absolute bottom-[2%] right-[2%] rounded-full bg-dark px-2 py-0.5 text-[10px] font-bold text-white sm:px-3 sm:py-1 sm:text-base">
          3D model · simulated water {shown.toFixed(1)} cm
        </p>
      )}
      {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center font-semibold">Browser ini tidak bisa menampilkan model 3D.</p>}
    </div>
  );

  if (record) {
    return (
      // Menutupi navigasi dan footer; ikon alat pengembang Next juga disembunyikan.
      <div className="fixed inset-0 z-[3000] grid cursor-none place-items-center bg-[#eef6fc]">
        <style>{"nextjs-portal{display:none}body{overflow:hidden}"}</style>
        {stage}
      </div>
    );
  }

  return (
    <div ref={frameBox} className={full ? "fixed inset-0 z-[3000] flex flex-col items-center justify-center gap-3 overflow-y-auto bg-[#eef6fc] p-3" : "space-y-3"}>
      {stage}
      {full && <p className="text-sm text-muted sm:hidden landscape:hidden">Putar HP ke posisi mendatar supaya modelnya lebih lebar.</p>}
      <div className={`flex flex-wrap items-center gap-2 ${full ? "w-full max-w-5xl justify-center" : ""}`}>
        <button type="button" className="btn" onClick={toggle}>
          {playing ? "Jeda" : "Naikkan air"}
        </button>
        <button type="button" className="btn-soft" onClick={() => setLevel(0)}>
          Kosongkan
        </button>
        {CAMERAS.map((c) => (
          <button key={c.name} type="button" aria-pressed={camera === c.name} className={`chip ${camera === c.name ? "bg-primary text-white" : "bg-tint text-primary"}`} onClick={() => setCamera(c.name)}>
            {c.label}
          </button>
        ))}
        <label className="flex items-center gap-2 text-sm font-semibold text-muted">
          <input type="checkbox" checked={labels} onChange={(e) => setLabels(e.target.checked)} />
          Label
        </label>
        <label className="flex min-w-48 flex-1 items-center gap-2 text-sm font-semibold text-muted">
          Air
          <input type="range" min={0} max={MAX_CM} step={0.1} value={shown} onChange={(e) => setLevel(Number(e.target.value))} className="w-full" />
        </label>
        <button type="button" className="btn-soft" aria-pressed={full} onClick={toggleFull}>
          {full ? "✕ Tutup layar penuh" : "⛶ Layar penuh"}
        </button>
      </div>
    </div>
  );
}
