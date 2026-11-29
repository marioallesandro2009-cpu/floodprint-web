"use client";

// Giliran Jemput: papan RT, HP penolong, dan titik kumpul. Teks layar berbahasa Inggris (video lomba).
import jsQR from "jsqr";
import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";

// ------------------------------------------------------------------ data

interface Person {
  id: string;
  name: string;
  houseId: string;
  needs: string;
  difficulty: number;
  pickupSeconds: number;
  status: string;
  helperId: string | null;
  helperName: string | null;
  round: number;
  slack: number | null;
  stale: boolean;
}
interface House {
  id: string;
  label: string;
  floorCm: number;
  secondsLeft: number | null;
  code: string;
}
interface Helper {
  id: string;
  name: string;
  role: string;
  houseId: string | null;
  offer: string | null;
}
interface Snapshot {
  now: number;
  running: boolean;
  water: number | null;
  shelterCode: string;
  codeChangesIn: number;
  houses: House[];
  queue: Person[];
  sar: string[];
  helpers: Helper[];
  events: { id: number; at: number; text: string; say?: string }[];
}

function useJemput() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch("/api/jemput", { cache: "no-store" });
        if (alive) setData(await res.json());
      } catch {
        // Polling berikutnya akan mencoba lagi.
      }
    };
    void load();
    const timer = setInterval(load, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const send = useCallback(async (action: Record<string, string>) => {
    setError("");
    const res = await fetch("/api/jemput", { method: "POST", body: JSON.stringify(action) });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error ?? "Action failed.");
      return false;
    }
    setData(body);
    return true;
  }, []);

  return { data, error, send };
}

// ------------------------------------------------------------------ tampilan kecil

const STATUS: Record<string, { label: string; className: string }> = {
  waiting: { label: "Waiting for helper", className: "bg-tint text-dark" },
  escalated_sar: { label: "Sent to SAR", className: "bg-level-red text-white" },
  claimed: { label: "On the way", className: "bg-primary text-white" },
  picked_up: { label: "Picked up", className: "bg-primary text-white" },
  arrived: { label: "At shelter, check", className: "bg-level-yellow text-black" },
  verified: { label: "Safe", className: "bg-level-green text-white" },
  refused: { label: "Refused", className: "bg-level-red text-white" },
  not_found: { label: "Not found", className: "bg-level-red text-white" },
};

function clock(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "--:--";
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Status({ status, stale }: { status: string; stale?: boolean }) {
  const s = STATUS[status] ?? STATUS.waiting;
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${s.className}`}>
      {s.label}
      {stale ? " · too long" : ""}
    </span>
  );
}

function QrImage({ text, size }: { text: string; size: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true;
    void QRCode.toDataURL(text, { margin: 1, width: size * 2, color: { dark: "#072F5F" } }).then((url) => alive && setSrc(url));
    return () => {
      alive = false;
    };
  }, [text, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt={`QR code ${text}`} width={size} height={size} className="rounded-xl bg-white" /> : <div style={{ width: size, height: size }} />;
}

/** Pemindai QR dari kamera HP. Kamera browser butuh https atau localhost; ada isian kode sebagai cadangan. */
function Scanner({ label, onCode }: { label: string; onCode: (code: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState("");
  const [typed, setTyped] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(onCode);
  useEffect(() => {
    done.current = onCode;
  });

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    let busy = false;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        timer = setInterval(async () => {
          if (busy || !el.videoWidth) return;
          canvas.width = el.videoWidth;
          canvas.height = el.videoHeight;
          const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(el, 0, 0);
          const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          if (!found) return;
          busy = true;
          if (await done.current(found.data)) setOpen(false);
          busy = false;
        }, 250);
      } catch {
        setProblem("Camera unavailable. Type the code below instead.");
        setOpen(false);
      }
    })();
    return () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open]);

  return (
    <div className="space-y-3">
      {open ? (
        <div className="space-y-2">
          <video ref={video} playsInline muted className="aspect-square w-full rounded-2xl bg-dark object-cover" />
          <button type="button" className="btn-soft w-full" onClick={() => setOpen(false)}>
            Cancel scan
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn w-full !py-4 text-xl"
          onClick={() => {
            setProblem("");
            setOpen(true);
          }}
        >
          {label}
        </button>
      )}
      {problem && <p className="font-semibold text-level-red">{problem}</p>}
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (typed.trim() && (await onCode(typed.trim()))) setTyped("");
        }}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Or type the code"
          aria-label="Code"
          className="field !mt-0 uppercase placeholder:normal-case"
        />
        <button type="submit" className="btn-soft shrink-0">
          OK
        </button>
      </form>
    </div>
  );
}

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-bold uppercase tracking-widest text-accent">FloodPrint · Giliran Jemput</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-dark sm:text-4xl">{title}</h1>
        <p className="text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function ErrorLine({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="rounded-2xl bg-level-red p-3 font-semibold text-white">
      {error}
    </p>
  ) : null;
}

// ------------------------------------------------------------------ papan RT

function Board({ data, send, error }: { data: Snapshot; send: (a: Record<string, string>) => Promise<boolean>; error: string }) {
  const spoken = useRef<number | null>(null);
  useEffect(() => {
    const last = data.events.at(-1)?.id ?? 0;
    if (spoken.current === null) {
      spoken.current = last; // jangan bacakan riwayat lama saat halaman dibuka
      return;
    }
    for (const e of data.events) {
      if (e.id <= spoken.current || !e.say || typeof speechSynthesis === "undefined") continue;
      const u = new SpeechSynthesisUtterance(e.say);
      u.lang = "en-US";
      speechSynthesis.speak(u);
    }
    spoken.current = last;
  }, [data.events]);

  const people = (houseId: string) => data.queue.filter((p) => p.houseId === houseId);
  const sar = data.queue.filter((p) => data.sar.includes(p.id));
  const safe = data.queue.filter((p) => p.status === "verified").length;

  return (
    <Shell title="RT Board" subtitle="One camera. A countdown for every house. Until everyone is safe.">
      <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-dark p-4 text-white">
        <div className="mr-auto">
          <p className="text-sm uppercase tracking-widest text-accent">Water at camera</p>
          <p className="text-4xl font-extrabold">{data.water === null ? "Steady" : `${data.water.toFixed(1)} cm`}</p>
        </div>
        <p className="text-2xl font-bold">
          {safe}/{data.queue.length} safe
        </p>
        <button
          type="button"
          className="btn !bg-accent !px-6 !py-3 text-lg"
          onClick={() => {
            if (typeof speechSynthesis !== "undefined") {
              const u = new SpeechSynthesisUtterance("Simulation started.");
              u.lang = "en-US";
              speechSynthesis.speak(u);
            }
            void send({ type: "start" });
          }}
        >
          {data.running ? "Restart simulation" : "Start simulation"}
        </button>
        <button type="button" className="btn-soft !px-5 !py-3" onClick={() => void send({ type: "reset" })}>
          Reset
        </button>
      </div>
      <ErrorLine error={error} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {[...data.houses]
            .sort((a, b) => (a.secondsLeft ?? Infinity) - (b.secondsLeft ?? Infinity))
            .map((house) => {
              const left = house.secondsLeft;
              const allSafe = people(house.id).every((p) => p.status === "verified");
              const urgent = !allSafe && left !== null && left < 90;
              return (
                <section key={house.id} className={`rounded-3xl border-2 bg-white p-4 ${allSafe ? "border-level-green" : urgent ? "border-level-red" : "border-line"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-2xl font-extrabold text-dark">
                      {house.label} <span className="text-base font-semibold text-muted">floor {house.floorCm} cm</span>
                    </h2>
                    <p className={`text-4xl font-extrabold tabular-nums ${allSafe ? "text-level-green" : urgent ? "text-level-red" : "text-primary"}`}>
                      {allSafe ? "All safe" : data.running ? (left === null ? "Measuring…" : left === 0 ? "Flooded" : clock(left)) : "--:--"}
                    </p>
                  </div>
                  <ul className="mt-3 divide-y divide-line">
                    {people(house.id).map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div>
                          <p className="text-lg font-bold">{p.name}</p>
                          <p className="text-sm text-muted">
                            {p.needs} · needs {clock(p.pickupSeconds)} to move
                          </p>
                        </div>
                        <div className="text-right">
                          <Status status={data.running ? p.status : "waiting"} stale={p.stale} />
                          <p className="mt-1 text-sm text-muted">
                            {p.helperName ? `Helper: ${p.helperName}` : data.running && p.round > 1 ? `Broadcast round ${p.round}` : ""}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
        </div>

        <aside className="space-y-3">
          <section className={`rounded-3xl p-4 ${sar.length ? "bg-level-red text-white" : "bg-white"}`}>
            <h2 className="text-xl font-extrabold">Search and rescue list</h2>
            {sar.length ? (
              <ol className="mt-2 list-decimal space-y-1 pl-5 font-semibold">
                {sar.map((p) => (
                  <li key={p.id}>
                    {p.name}, {data.houses.find((h) => h.id === p.houseId)?.label} ({STATUS[p.status]?.label})
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-muted">Nobody yet.</p>
            )}
          </section>
          <section className="rounded-3xl bg-white p-4">
            <h2 className="text-xl font-extrabold text-dark">Activity</h2>
            <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto text-sm">
              {[...data.events].reverse().map((e) => (
                <li key={e.id}>
                  <span className="text-muted tabular-nums">{new Date(e.at).toLocaleTimeString("en-GB")}</span> {e.text}
                </li>
              ))}
              {!data.events.length && <li className="text-muted">{data.running ? "Waiting for helpers…" : "Press Start simulation."}</li>}
            </ul>
          </section>
          <section className="rounded-3xl bg-white p-4">
            <h2 className="text-xl font-extrabold text-dark">Door stickers</h2>
            <p className="text-sm text-muted">Helpers scan these at the house.</p>
            <div className="mt-2 flex flex-wrap gap-3">
              {data.houses.map((h) => (
                <figure key={h.id} className="text-center">
                  <QrImage text={h.code} size={96} />
                  <figcaption className="text-xs font-semibold">{h.code}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </Shell>
  );
}

// ------------------------------------------------------------------ HP penolong

function HelperPhone({ data, helper, send, error }: { data: Snapshot; helper: Helper; send: (a: Record<string, string>) => Promise<boolean>; error: string }) {
  const mine = data.queue.find((p) => p.helperId === helper.id && (p.status === "claimed" || p.status === "picked_up"));
  const offer = data.queue.find((p) => p.id === helper.offer);
  const house = (p: Person) => data.houses.find((h) => h.id === p.houseId)!;
  const offered = useRef<string | null>(null);
  useEffect(() => {
    if (offer && offered.current !== offer.id && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate([300, 150, 300]);
    offered.current = offer?.id ?? null;
  }, [offer]);

  const action = (type: string, personId: string, code?: string) => send({ type, helperId: helper.id, personId, ...(code ? { code } : {}) });

  return (
    <Shell title={`Hi, ${helper.name}`} subtitle={`${helper.role}${helper.houseId ? ` · lives in House ${helper.houseId}` : ""}`}>
      <ErrorLine error={error} />
      {mine ? (
        <div className="space-y-4 rounded-3xl bg-primary p-5 text-white">
          <p className="text-sm font-bold uppercase tracking-widest text-tint">{mine.status === "claimed" ? "Your task" : "Take them to the shelter"}</p>
          <p className="text-3xl font-extrabold leading-tight">
            {mine.status === "claimed" ? "Pick up" : "Bring"} {mine.name}, {house(mine).label}
          </p>
          <p className="text-lg">{mine.needs}</p>
          <p className="text-5xl font-extrabold tabular-nums">{clock(house(mine).secondsLeft)} left</p>
          <div className="rounded-2xl bg-white p-4 text-ink">
            {mine.status === "claimed" ? (
              <Scanner label="Scan house QR" onCode={(code) => action("pickup", mine.id, code)} />
            ) : (
              <Scanner label="Scan shelter code" onCode={(code) => action("arrive", mine.id, code)} />
            )}
          </div>
          <button type="button" className="w-full rounded-full border-2 border-white py-3 text-lg font-bold" onClick={() => void action("drop", mine.id)}>
            Can&apos;t continue
          </button>
          {mine.status === "claimed" && (
            <div className="flex justify-center gap-6 text-sm underline">
              <button type="button" onClick={() => void action("refuse", mine.id)}>
                Resident refused
              </button>
              <button type="button" onClick={() => void action("not_found", mine.id)}>
                Not found
              </button>
            </div>
          )}
        </div>
      ) : offer ? (
        <div className="space-y-4 rounded-3xl bg-level-red p-5 text-white">
          <p className="text-sm font-bold uppercase tracking-widest">Pickup request{offer.round > 1 ? ` · round ${offer.round}` : ""}</p>
          <p className="text-3xl font-extrabold leading-tight">
            Pick up {offer.name}, {house(offer).label}
          </p>
          <p className="text-lg">{offer.needs}</p>
          <p className="text-5xl font-extrabold tabular-nums">{clock(house(offer).secondsLeft)} left</p>
          <button type="button" className="w-full rounded-full bg-white py-4 text-2xl font-extrabold text-level-red" onClick={() => void action("claim", offer.id)}>
            I&apos;ll pick up
          </button>
        </div>
      ) : (
        <div className="rounded-3xl bg-tint p-5">
          <p className="text-2xl font-extrabold text-dark">{data.running ? "No task for you right now" : "Standing by"}</p>
          <p className="text-muted">{data.running ? "Stay ready. New requests appear here." : "Waiting for the RT board to start."}</p>
        </div>
      )}
    </Shell>
  );
}

// ------------------------------------------------------------------ titik kumpul

function Shelter({ data, send, error }: { data: Snapshot; send: (a: Record<string, string>) => Promise<boolean>; error: string }) {
  const waiting = data.queue.filter((p) => p.status === "arrived");
  const safe = data.queue.filter((p) => p.status === "verified");
  const house = (p: Person) => data.houses.find((h) => h.id === p.houseId)?.label;
  return (
    <Shell title="Shelter check-in" subtitle="Helpers scan this code. Then confirm each person here.">
      <div className="flex flex-col items-center rounded-3xl bg-white p-5">
        <QrImage text={`FP-SHELTER-${data.shelterCode}`} size={240} />
        <p className="mt-3 text-4xl font-extrabold tracking-[0.3em] text-dark">{data.shelterCode}</p>
        <p className="text-muted">Changes in {data.codeChangesIn} s</p>
      </div>
      <ErrorLine error={error} />
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold text-dark">Arriving ({waiting.length})</h2>
        {waiting.map((p) => (
          <div key={p.id} className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${p.stale ? "bg-level-red text-white" : "bg-level-yellow"}`}>
            <div>
              <p className="text-xl font-bold">{p.name}</p>
              <p className="text-sm">
                {house(p)} · with {p.helperName}
              </p>
            </div>
            <button type="button" className="rounded-full bg-level-green px-5 py-3 text-lg font-extrabold text-white" onClick={() => void send({ type: "verify", personId: p.id })}>
              Arrived
            </button>
          </div>
        ))}
        {!waiting.length && <p className="text-muted">Nobody waiting.</p>}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-extrabold text-dark">Safe ({safe.length})</h2>
        {safe.map((p) => (
          <p key={p.id} className="rounded-2xl bg-level-green p-3 font-bold text-white">
            ✓ {p.name}, {house(p)}
          </p>
        ))}
      </section>
    </Shell>
  );
}

// ------------------------------------------------------------------ pintu masuk

export default function Jemput({ view, name }: { view: string; name: string }) {
  const { data, error, send } = useJemput();
  if (!data) return <p className="py-10 text-lg">Loading…</p>;

  if (view === "rt") return <Board data={data} send={send} error={error} />;
  if (view === "shelter") return <Shelter data={data} send={send} error={error} />;
  const helper = data.helpers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  if (view === "helper" && helper) return <HelperPhone data={data} helper={helper} send={send} error={error} />;

  return (
    <Shell title="Giliran Jemput" subtitle="Until everyone is safe. Open one screen per device.">
      <div className="grid gap-3 sm:grid-cols-3">
        <Link href="/jemput?view=rt" className="rounded-3xl bg-dark p-5 text-white">
          <p className="text-2xl font-extrabold">RT Board</p>
          <p className="text-tint">Laptop</p>
        </Link>
        <Link href="/jemput?view=shelter" className="rounded-3xl bg-level-green p-5 text-white">
          <p className="text-2xl font-extrabold">Shelter</p>
          <p>Check-in phone</p>
        </Link>
        <div className="space-y-2 rounded-3xl bg-primary p-5 text-white">
          <p className="text-2xl font-extrabold">Helper phone</p>
          {data.helpers.map((h) => (
            <Link key={h.id} href={`/jemput?view=helper&name=${encodeURIComponent(h.name)}`} className="block rounded-full bg-white/15 px-4 py-2 font-semibold">
              {h.name} · {h.role}
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}
