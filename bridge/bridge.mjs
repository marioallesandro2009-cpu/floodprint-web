// Jembatan USB: baca Serial ESP32-C3 lalu tulis titik & peringatan ke Firestore.
//   node --env-file=../.env.local --env-file=.env bridge.mjs            baca alat
//   node --env-file=../.env.local --env-file=.env bridge.mjs --uji      tanpa alat: kirim urutan aman > waspada > bahaya > aman
//   tambahkan --kering untuk hanya mencetak, tanpa menulis ke Firebase
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  Timestamp,
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { ReadlineParser, SerialPort } from "serialport";
import { createEta } from "./eta.mjs";
import { describe, parseLine, sample } from "./mapping.mjs";

const dry = process.argv.includes("--kering");
const test = process.argv.includes("--uji");
const env = process.env;
const siteId = env.SITE_ID || "titik-1";

function need(name) {
  if (!env[name]) {
    console.error(`${name} belum diisi (.env.local atau bridge/.env).`);
    process.exit(1);
  }
  return env[name];
}

let db = null;
let siteName = siteId;
if (!dry) {
  const app = initializeApp({
    apiKey: need("NEXT_PUBLIC_FIREBASE_API_KEY"),
    projectId: need("NEXT_PUBLIC_FIREBASE_PROJECT_ID"),
    appId: need("NEXT_PUBLIC_FIREBASE_APP_ID"),
  });
  await signInWithEmailAndPassword(getAuth(app), need("ADMIN_EMAIL"), need("ADMIN_PASSWORD"));
  db = getFirestore(app);
  const site = await getDoc(doc(db, "sites", siteId));
  if (!site.exists()) {
    console.error(`Titik "${siteId}" belum ada. Buat dulu di web: Admin > Titik, lalu salin ID alatnya ke SITE_ID.`);
    process.exit(1);
  }
  siteName = site.data().name;
}

/** Peringatan lama di titik ini ditutup, lalu (bila tidak aman) dibuat yang baru. */
async function publish(info) {
  console.log(`${new Date().toLocaleTimeString("id-ID")}  ${info.level.padEnd(6)} ${info.cause.padEnd(9)} air ${info.waterLevelCm}/${info.limitCm} cm`);
  if (!db) return;
  const now = Timestamp.now();
  const open = await getDocs(query(collection(db, "alerts"), where("siteId", "==", siteId), where("resolvedAt", "==", null)));
  await Promise.all(open.docs.map((d) => updateDoc(d.ref, { resolvedAt: now })));
  await addDoc(collection(db, "alerts"), {
    siteId,
    siteName,
    ...info,
    createdAt: now,
    resolvedAt: info.level === "green" ? now : null,
  });
  await updateDoc(doc(db, "sites", siteId), { status: info.level, updatedAt: now });
}

let last = "";
let queue = Promise.resolve();
// Pembacaan dikirim tiap 5 detik (±17.000 tulisan/hari bila menyala terus).
const SAMPLE_MS = 5000;
let sentAt = 0;
const eta = createEta();
function handle(line) {
  if (line.startsWith("#")) return console.log(line);
  const reading = parseLine(line);
  if (!reading) return;
  const now = sample(reading);
  const etaSeconds = eta(Date.now(), Math.max(now.h1, now.h2), now.limit);
  if (db && Date.now() - sentAt >= SAMPLE_MS) {
    sentAt = Date.now();
    updateDoc(doc(db, "sites", siteId), { reading: { ...now, etaSeconds }, readingAt: Timestamp.now() }).catch((error) =>
      console.error("Gagal kirim pembacaan:", error.message),
    );
  }
  const info = describe(reading);
  if (info.level !== "green" && etaSeconds !== null) info.minutesToOverflow = Math.ceil(etaSeconds / 60);
  // Ditulis hanya saat status atau penyebab berubah, supaya kuota Firestore hemat.
  const key = `${info.level}:${info.cause}`;
  if (key === last) return;
  last = key;
  queue = queue
    .then(() => publish(info))
    .catch((error) => {
      last = ""; // coba lagi di baris berikutnya
      console.error("Gagal kirim:", error.message);
    });
}

if (test) {
  const lines = [
    "0,7.80,8.20,3.00,2.60,0.40,0,AMAN",
    "1,6.00,8.60,4.80,2.20,2.00,1,WASPADA",
    "2,3.20,9.00,7.60,1.80,5.80,1,BAHAYA",
    "3,7.90,9.10,2.90,1.70,0.40,0,AMAN",
  ];
  for (const line of lines) {
    handle(line);
    await new Promise((resolve) => setTimeout(resolve, dry ? 100 : 8000));
  }
  await queue;
  process.exit(0);
}

const ports = await SerialPort.list();
const path = env.SERIAL_PORT || ports.find((p) => p.vendorId?.toLowerCase() === "303a")?.path;
if (!path) {
  console.error("ESP32 tidak ditemukan. Colok kabel USB-C, atau isi SERIAL_PORT=COMx di bridge/.env.");
  process.exit(1);
}
const port = new SerialPort({ path, baudRate: 115200 });
port.on("open", () => {
  console.log(`Terhubung ke ${path}. Titik: ${siteName}. Ctrl+C untuk berhenti.`);
  // ESP32-C3 (USB CDC) baru mengirim setelah DTR aktif.
  port.set({ dtr: true, rts: false });
});
port.on("error", (error) => {
  console.error(`Port ${path} gagal: ${error.message}. Tutup Serial Monitor Arduino.`);
  process.exit(1);
});
port.on("close", () => {
  console.error("Alat terputus.");
  process.exit(1);
});
port.pipe(new ReadlineParser({ delimiter: "\n" })).on("data", (line) => handle(line.trim()));
