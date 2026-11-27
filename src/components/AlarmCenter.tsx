"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useOpenAlerts } from "@/lib/data";
import { CAUSES, LEVELS } from "@/lib/levels";

function beep(context: AudioContext, times: number) {
  for (let i = 0; i < times; i++) {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "square";
    osc.frequency.value = 880;
    gain.gain.value = 0.12;
    osc.connect(gain).connect(context.destination);
    osc.start(context.currentTime + i * 0.4);
    osc.stop(context.currentTime + i * 0.4 + 0.22);
  }
}

/** Alarm di semua halaman: muncul sendiri selama ada peringatan kuning/merah yang belum selesai. */
export default function AlarmCenter() {
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string>>(new Set());

  const open = useOpenAlerts();
  const top = open[0];
  const keys = open.map((a) => `${a.id}:${a.level}`).join("|");

  useEffect(() => {
    const fresh = keys.split("|").filter((key) => key && !seen.current.has(key));
    fresh.forEach((key) => seen.current.add(key));
    if (!fresh.length || !sound || !audio.current) return;
    beep(audio.current, fresh.some((key) => key.endsWith(":red")) ? 6 : 3);
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && top) {
      new Notification(`${LEVELS[top.level].label}: ${top.siteName}`, { body: top.message, tag: top.id });
    }
  }, [keys, sound, top]);

  const toggle = () => {
    if (sound) return setSound(false);
    audio.current ??= new AudioContext();
    beep(audio.current, 1);
    if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
    setSound(true);
  };

  if (!top) return null;
  const level = LEVELS[top.level];

  return (
    <div role="alert" className="mx-auto mt-3 w-full max-w-6xl px-4">
      <div className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-2.5 ${level.bg} ${level.on}`}>
      <span className={`text-2xl ${top.level === "red" ? "animate-pulse" : ""}`} aria-hidden="true">
        ⚠
      </span>
      <Link href={`/alert/${top.id}`} className="min-w-48 flex-1">
        <span className="block font-bold">
          {level.label} · {top.siteName}
        </span>
        <span className="block text-sm">
          {CAUSES[top.cause]}, air {top.waterLevelCm} cm{open.length > 1 && ` · ${open.length - 1} peringatan lain`}
        </span>
      </Link>
      <button type="button" onClick={toggle} className="chip bg-white !py-1.5 text-ink">
        {sound ? "Matikan suara" : "Aktifkan suara"}
      </button>
      </div>
    </div>
  );
}
