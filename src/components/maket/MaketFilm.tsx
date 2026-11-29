"use client";

// Film 20 detik: maket dirakit satu per satu, dikelilingi kamera, lalu air naik.
// ?film=1 memutar sendiri; ?film=1&manual=1 menunggu window.__film(detik) untuk dirender bingkai demi bingkai.
import { useEffect, useRef, useState } from "react";
import { floodedIds } from "@/lib/maket.mjs";
import type { Label } from "./scene";

const SECONDS = 20;

// Sinkron dengan narasi bagian Maket.
const CAPTIONS: [number, string][] = [
  [0, "Three gallons: a tank, a channel, a basin"],
  [8, "A phone stands in for a CCTV camera"],
  [12, "As the water rises, each house turns red in turn"],
];
const STACK_FROM = 9;
const STACK_TO = 13;

declare global {
  interface Window {
    __film?: (seconds: number) => Promise<void>;
  }
}

export default function MaketFilm({ manual }: { manual: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [labels, setLabels] = useState<Label[]>([]);
  const layer = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const chip = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let stopped = false;
    let frame = 0;
    let cleanup = () => {};
    const target = canvas.current!;

    void import("./scene").then(({ createScene, LABELS }) => {
      if (stopped) return;
      setLabels(LABELS);
      const model = createScene(target, { interactive: false, hd: true });
      const resize = () => model.resize(target.clientWidth, target.clientHeight);
      const observer = new ResizeObserver(resize);
      observer.observe(target);
      resize();

      const draw = (t: number) => {
        const { cm, shown } = model.film(t);
        model.render();
        const flooded = floodedIds(cm);
        for (const node of layer.current?.children ?? []) {
          const el = node as HTMLElement;
          const label = LABELS.find((l) => l.id === el.dataset.id)!;
          const at = model.project(label.at);
          el.style.opacity = shown.has(label.id) && at.visible ? "1" : "0";
          el.style.left = `${at.x}%`;
          el.style.top = `${at.y}%`;
          el.dataset.flooded = String(flooded.includes(label.id));
        }
        const line = [...CAPTIONS].reverse().find(([from]) => t >= from)![1];
        if (caption.current && caption.current.textContent !== line) caption.current.textContent = line;
        if (chip.current) chip.current.style.opacity = t >= STACK_FROM && t < STACK_TO ? "1" : "0";
      };

      if (manual) {
        window.__film = async (t) => {
          draw(t);
          await new Promise((done) => requestAnimationFrame(() => done(null)));
        };
      } else {
        const start = performance.now();
        const loop = (now: number) => {
          draw(Math.min(SECONDS, ((now - start) / 1000) % (SECONDS + 2)));
          frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      }
      cleanup = () => {
        observer.disconnect();
        model.dispose();
        delete window.__film;
      };
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, [manual]);

  return (
    <div className="fixed inset-0 z-[3000] grid place-items-center bg-[#eef6fc]">
      <style>{"nextjs-portal{display:none}body{overflow:hidden}"}</style>
      <div className="relative aspect-video w-[min(100vw,177.78vh)] overflow-hidden" style={{ containerType: "inline-size" }}>
        <canvas ref={canvas} aria-label="3D film of the maquette being assembled" className="absolute inset-0 h-full w-full" />
        <div ref={layer} className="pointer-events-none absolute inset-0">
          {labels.map((l) => (
            <span
              key={l.id}
              data-id={l.id}
              style={{ opacity: 0, fontSize: "1.1cqw" }}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-pre rounded-2xl text-center leading-tight bg-white/95 px-[0.7em] py-[0.15em] font-bold text-dark shadow-sm data-[flooded=true]:bg-level-red data-[flooded=true]:text-white"
            >
              {l.text}
            </span>
          ))}
        </div>
        <p ref={caption} className="absolute bottom-[4%] left-[3%] rounded-full bg-dark font-extrabold text-white" style={{ fontSize: "2.1cqw", padding: "0.45em 1.1em" }} />
        <p ref={chip} className="absolute bottom-[4.2%] right-[1.5%] rounded-full bg-white font-bold text-dark shadow-sm" style={{ opacity: 0, fontSize: "1.25cqw", padding: "0.3em 0.9em" }}>
          Next.js · Firebase · Android
        </p>
        <p className="absolute bottom-[1%] right-[1.5%] font-semibold text-muted" style={{ fontSize: "1.05cqw" }}>
          3D illustration · simulated water
        </p>
      </div>
    </div>
  );
}
