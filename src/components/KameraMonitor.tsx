"use client";

// Kamera menggantikan sensor: baca tinggi air hulu dan hilir, cari benda asing, kirim ke server.
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { saveDoc, useAdmin, useAlerts, useSites } from "@/lib/data";
import { CAUSES, LEVELS } from "@/lib/levels";
import type { Cause, Level } from "@/lib/types";
import {
  assess,
  brightness,
  createEta,
  createHold,
  foreignShare,
  hsv,
  median,
  waterFill,
  waterMatcher,
  type Box,
} from "@/lib/vision.mjs";

const WIDTH = 640;
const KEY = "floodprint-kamera";
const TICK_MS = 200;
const SEND_MS = 5000; // sama dengan jembatan USB, supaya kuota Firestore hemat

type BoxName = "up" | "down" | "debris";
type Mode = BoxName | "color";

interface Settings {
  up: Box | null;
  down: Box | null;
  debris: Box | null;
  color: { h: number; s: number; v: number } | null;
  limitCm: number;
  tolerance: number;
  /** Persen area yang harus tertutup benda asing. */
  objectPercent: number;
  /** Gambar saluran kosong (PNG data URL). */
  empty: string | null;
}

const DEFAULTS: Settings = {
  up: null,
  down: null,
  debris: null,
  color: null,
  limitCm: 8,
  tolerance: 25,
  objectPercent: 8,
  empty: null,
};

const BOXES: Record<BoxName, { label: string; stroke: string }> = {
  up: { label: "Hulu", stroke: "#16a34a" },
  down: { label: "Hilir", stroke: "#f59e0b" },
  debris: { label: "Sampah", stroke: "#dc2626" },
};

interface View {
  h1: number;
  h2: number;
  level: Level;
  cause: Cause;
  object: number;
  etaSeconds: number | null;
}

function load(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>) };
  } catch {
    return DEFAULTS;
  }
}

export default function KameraMonitor() {
  const { data: admin } = useAdmin();
  const { data: sites } = useSites();
  const { data: alerts } = useAlerts();

  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [running, setRunning] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [mode, setMode] = useState<Mode>("up");
  const [view, setView] = useState<View | null>(null);
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [picked, setPicked] = useState("");

  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<ImageData | null>(null);
  const empty = useRef<ImageData | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const draft = useRef<Box | null>(null);

  const siteId = picked || sites?.[0]?.id || "";
  const live = useRef({ settings, sending, siteId, sites, alerts, mode });
  useEffect(() => {
    live.current = { settings, sending: sending && !!admin, siteId, sites, alerts, mode };
  });

  function update(patch: Partial<Settings>) {
    setSettings((old) => {
      const next = { ...old, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  // Gambar kosong disimpan sebagai PNG; ubah kembali jadi piksel.
  useEffect(() => {
    empty.current = null;
    if (!settings.empty) return;
    const image = new Image();
    image.onload = () => {
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      empty.current = ctx.getImageData(0, 0, c.width, c.height);
    };
    image.src = settings.empty;
  }, [settings.empty]);

  async function start(id: string) {
    setNotice("");
    try {
      stop();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: id ? { deviceId: { exact: id } } : { width: 1280, facingMode: "environment" },
      });
      const el = video.current!;
      el.srcObject = stream;
      await el.play();
      setSettings(load());
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"));
      setRunning(true);
    } catch {
      setNotice("Kamera tidak bisa dibuka. Izinkan akses kamera, dan buka lewat localhost atau https.");
    }
  }

  function stop() {
    const stream = video.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((track) => track.stop());
    if (video.current) video.current.srcObject = null;
    frame.current = null;
    setRunning(false);
    setView(null);
  }

  useEffect(() => {
    const el = video.current;
    return () => (el?.srcObject as MediaStream | null)?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!running) return;
    const hold = createHold();
    const eta = createEta();
    let history: { up: number; down: number; object: number }[] = [];
    let sentAt = 0;
    let lastKey = "";
    let busy = false;

    const timer = setInterval(() => {
      const el = video.current;
      const c = canvas.current;
      if (!el || !c || !el.videoWidth) return;
      const height = Math.round((WIDTH * el.videoHeight) / el.videoWidth);
      if (c.width !== WIDTH || c.height !== height) {
        c.width = WIDTH;
        c.height = height;
      }
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(el, 0, 0, WIDTH, height);
      const image = ctx.getImageData(0, 0, WIDTH, height);
      frame.current = image;

      const s = live.current.settings;
      let reading: View | null = null;
      let problem = "";
      if (brightness(image) < 25) problem = "Gambar terlalu gelap. Pembacaan dihentikan.";
      else if (s.up && s.down && s.color && s.limitCm > 0) {
        const isWater = waterMatcher(s.color, s.tolerance);
        const base = empty.current;
        const object =
          s.debris && base && base.width === WIDTH && base.height === height
            ? foreignShare(image, base, s.debris, isWater) * 100
            : 0;
        history = [...history, { up: waterFill(image, s.up, isWater), down: waterFill(image, s.down, isWater), object }].slice(-7);
        const h1 = median(history.map((x) => x.up)) * s.limitCm;
        const h2 = median(history.map((x) => x.down)) * s.limitCm;
        const share = median(history.map((x) => x.object));
        const now = Date.now();
        const info = hold(now, assess({ h1, h2, limit: s.limitCm, object: share >= s.objectPercent }));
        const etaSeconds = eta(now, Math.max(h1, h2), s.limitCm);
        reading = { h1, h2, level: info.level, cause: info.cause, object: share, etaSeconds };

        const target = live.current.siteId;
        const site = live.current.sites?.find((x) => x.id === target);
        if (live.current.sending && site && history.length >= 5 && !busy) {
          const key = `${target}:${info.level}:${info.cause}`;
          const changed = key !== lastKey;
          if (changed || now - sentAt >= SEND_MS) {
            sentAt = now;
            busy = true;
            const round = (x: number) => Math.round(x * 10) / 10;
            const work = async () => {
              await saveDoc("sites", target, {
                reading: { h1: round(h1), h2: round(h2), limit: s.limitCm, etaSeconds },
                readingAt: now,
              });
              if (!changed) return;
              const open = (live.current.alerts ?? []).filter((a) => a.siteId === target && a.resolvedAt === null);
              await Promise.all(open.map((a) => saveDoc("alerts", a.id, { resolvedAt: now })));
              await saveDoc("alerts", null, {
                siteId: target,
                siteName: site.name,
                ...info,
                minutesToOverflow: info.level !== "green" && etaSeconds !== null ? Math.ceil(etaSeconds / 60) : null,
                createdAt: now,
                resolvedAt: info.level === "green" ? now : null,
              });
              await saveDoc("sites", target, { status: info.level, updatedAt: now });
              lastKey = key;
            };
            work()
              .then(() => setNotice(""))
              .catch(() => setNotice("Gagal mengirim. Periksa internet dan akun admin."))
              .finally(() => (busy = false));
          }
        }
      } else history = [];

      // Kotak kalibrasi dan garis air digambar di atas gambar.
      ctx.lineWidth = 2;
      ctx.font = "bold 14px system-ui";
      for (const name of Object.keys(BOXES) as BoxName[]) {
        const box = live.current.mode === name && draft.current ? draft.current : s[name];
        if (!box) continue;
        ctx.strokeStyle = ctx.fillStyle = BOXES[name].stroke;
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.fillText(BOXES[name].label, box.x + 2, Math.max(12, box.y - 4));
        if (reading && name !== "debris") {
          const cm = name === "up" ? reading.h1 : reading.h2;
          const y = box.y + box.h - (cm / s.limitCm) * box.h;
          ctx.fillRect(box.x - 6, y - 2, box.w + 12, 4);
        }
      }
      setView(reading);
      if (problem) setNotice(problem);
      else setNotice((old) => (old.startsWith("Gambar terlalu gelap") ? "" : old));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [running]);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const c = event.currentTarget;
    const r = c.getBoundingClientRect();
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
    return {
      x: clamp(((event.clientX - r.left) / r.width) * c.width, c.width - 1),
      y: clamp(((event.clientY - r.top) / r.height) * c.height, c.height - 1),
    };
  }

  const span = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  });

  function down(event: PointerEvent<HTMLCanvasElement>) {
    const p = point(event);
    const image = frame.current;
    if (!image) return;
    if (mode === "color") {
      // Rata-rata 7x7 piksel di sekitar titik yang diklik.
      const sum = [0, 0, 0];
      let n = 0;
      for (let y = Math.max(0, p.y - 3); y <= Math.min(image.height - 1, p.y + 3); y++)
        for (let x = Math.max(0, p.x - 3); x <= Math.min(image.width - 1, p.x + 3); x++) {
          const i = (y * image.width + x) * 4;
          for (let k = 0; k < 3; k++) sum[k] += image.data[i + k];
          n++;
        }
      const color = hsv(sum[0] / n, sum[1] / n, sum[2] / n);
      if (color.s < 0.25) setNotice("Warna itu terlalu pucat. Klik tepat pada air berwarna.");
      else {
        setNotice("");
        update({ color });
      }
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = p;
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current) draft.current = span(drag.current, point(event));
  }

  function up(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || mode === "color") return;
    const box = span(drag.current, point(event));
    drag.current = null;
    draft.current = null;
    if (box.w < 5 || box.h < 10) return;
    update({ [mode]: box });
    setMode(mode === "up" ? "down" : mode === "down" ? "color" : mode);
  }

  function captureEmpty() {
    const image = frame.current;
    if (!image) return;
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    c.getContext("2d")!.putImageData(image, 0, 0);
    update({ empty: c.toDataURL("image/png") });
  }

  const missing = [
    !settings.up && "kotak hulu",
    !settings.down && "kotak hilir",
    !settings.color && "warna air",
  ].filter(Boolean);

  const steps: { mode: Mode; label: string; done: boolean }[] = [
    { mode: "up", label: "Kotak hulu", done: !!settings.up },
    { mode: "down", label: "Kotak hilir", done: !!settings.down },
    { mode: "color", label: "Warna air", done: !!settings.color },
    { mode: "debris", label: "Kotak sampah", done: !!settings.debris },
  ];

  const level = view ? LEVELS[view.level] : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="title">Kamera pemantau</h1>
        <p className="text-muted">Kamera dari samping saluran bening membaca tinggi air hulu dan hilir.</p>
      </div>

      {notice && (
        <p role="alert" className="card !border-level-red text-level-red">
          {notice}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <video ref={video} playsInline muted className="hidden" />
          {running ? (
            <canvas
              ref={canvas}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              aria-label="Gambar kamera. Seret untuk membuat kotak kalibrasi."
              className="w-full cursor-crosshair touch-none rounded-3xl bg-dark"
            />
          ) : (
            <div className="grid aspect-video place-items-center rounded-3xl bg-dark">
              <button type="button" className="btn" onClick={() => void start(deviceId)}>
                Nyalakan kamera
              </button>
            </div>
          )}

          {running && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {steps.map((step, i) => (
                  <button
                    key={step.mode}
                    type="button"
                    aria-pressed={mode === step.mode}
                    onClick={() => setMode(step.mode)}
                    className={`chip ${mode === step.mode ? "bg-primary text-white" : "bg-tint text-primary"}`}
                  >
                    {i + 1}. {step.label} {step.done ? "✓" : ""}
                  </button>
                ))}
                <button type="button" className="btn-soft" onClick={captureEmpty}>
                  5. Rekam saluran kosong {settings.empty ? "✓" : ""}
                </button>
              </div>
              <p className="text-sm text-muted">
                {mode === "color"
                  ? "Klik tepat pada air berwarna."
                  : mode === "debris"
                    ? "Seret kotak di tempat sampah akan tersangkut, antara hulu dan hilir. Rekam saluran kosong saat belum ada air."
                    : "Seret kotak: tepi bawah di dasar saluran, tepi atas di batas air penuh."}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {devices.length > 1 && (
                  <select
                    aria-label="Pilih kamera"
                    className="field !mt-0 !w-auto"
                    value={deviceId}
                    onChange={(e) => {
                      setDeviceId(e.target.value);
                      void start(e.target.value);
                    }}
                  >
                    <option value="">Kamera bawaan</option>
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Kamera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                )}
                <button type="button" className="btn-soft" onClick={stop}>
                  Matikan kamera
                </button>
              </div>
            </>
          )}
        </div>

        <aside className="space-y-3">
          <div role="status" className={`rounded-3xl p-5 ${level ? `${level.bg} ${level.on}` : "bg-tint"}`}>
            <p className="text-3xl font-bold">{level ? level.label : "Belum ada data"}</p>
            <p>
              {view
                ? CAUSES[view.cause]
                : running && missing.length
                  ? `Lengkapi: ${missing.join(", ")}.`
                  : "Nyalakan kamera untuk mulai."}
            </p>
            {view && (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
                <dt>Hulu</dt>
                <dd className="text-right font-bold">{view.h1.toFixed(1)} cm</dd>
                <dt>Hilir</dt>
                <dd className="text-right font-bold">{view.h2.toFixed(1)} cm</dd>
                <dt>Benda asing</dt>
                <dd className="text-right font-bold">{settings.debris && settings.empty ? `${Math.round(view.object)}%` : "belum diatur"}</dd>
                <dt>Perkiraan penuh</dt>
                <dd className="text-right font-bold">{view.etaSeconds === null ? "-" : `${view.etaSeconds} detik`}</dd>
              </dl>
            )}
          </div>

          <div className="card space-y-3">
            <h2 className="section-title">Kirim ke web dan app</h2>
            {!admin ? (
              <p className="text-sm">
                <Link href="/admin" className="font-semibold text-primary underline">
                  Masuk sebagai admin
                </Link>{" "}
                untuk mengirim. Tanpa masuk, hasil hanya tampil di sini.
              </p>
            ) : !sites?.length ? (
              <p className="text-sm">Belum ada titik pantau. Tambahkan di Admin.</p>
            ) : (
              <>
                <label className="block text-sm font-semibold text-muted">
                  Titik pantau
                  <select className="field" value={siteId} onChange={(e) => setPicked(e.target.value)}>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={sending} onChange={(e) => setSending(e.target.checked)} />
                  Kirim status sekarang
                </label>
              </>
            )}
          </div>

          <div className="card space-y-3">
            <h2 className="section-title">Setelan</h2>
            <label className="block text-sm font-semibold text-muted">
              Tinggi kotak sebenarnya (cm)
              <input
                type="number"
                min={1}
                step={0.5}
                className="field"
                value={settings.limitCm || ""}
                onChange={(e) => update({ limitCm: Number(e.target.value) })}
              />
            </label>
            <label className="block text-sm font-semibold text-muted">
              Toleransi warna: {settings.tolerance}
              <input
                type="range"
                min={8}
                max={60}
                className="w-full"
                value={settings.tolerance}
                onChange={(e) => update({ tolerance: Number(e.target.value) })}
              />
            </label>
            <label className="block text-sm font-semibold text-muted">
              Batas benda asing: {settings.objectPercent}% area
              <input
                type="range"
                min={2}
                max={40}
                className="w-full"
                value={settings.objectPercent}
                onChange={(e) => update({ objectPercent: Number(e.target.value) })}
              />
            </label>
          </div>
        </aside>
      </div>
    </div>
  );
}
