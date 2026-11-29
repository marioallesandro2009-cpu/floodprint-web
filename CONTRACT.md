# FLOODPRINT shared contract (web <-> app)

## Backend: Firebase (Firestore + Cloud Messaging)
Collection `sites/{siteId}`:
  name: string, address?: string, lat: number, lng: number (0,0 = belum diatur),
  status: "green" | "yellow" | "red", updatedAt: timestamp,
  reading?: {h1, h2, limit (cm), etaSeconds: number|null (perkiraan detik sampai batas)}, readingAt?: timestamp
  (dikirim alat tiap 5 detik; lewat 20 detik = "Alat terputus")

Collection `alerts/{alertId}`:
  siteId: string, siteName: string,
  level: "green" | "yellow" | "red",
  cause: "normal" | "high_flow" | "blockage",
  waterLevelCm: number, limitCm: number,
  minutesToOverflow: number | null,
  message: string (Bahasa Indonesia, 1-2 kalimat),
  createdAt: timestamp, resolvedAt: timestamp | null

FCM topics: `site_{siteId}` dan `level_red`.
Push data payload: { alertId, siteId, level, cause }.

## Web API (dipakai juga oleh app)
GET /api/news      -> [{ title, source, url, publishedAt, imageUrl? }]
GET /api/education -> [{ slug, title, summary, body (markdown), sources: [{label,url}] }]

## Deep link
https://<domain>/alert/{alertId} membuka detail peringatan di app (Android App Links)
dan di web.

## Warna level
green #1F7A3D, yellow #F2AE00, red #C62828
Tema (dari logo): biru tua #072F5F, biru #0B5AA8, biru muda #1A97DC, latar #E9F4FC.

## Konten admin (dibaca web dan app)
Collection `news/{newsId}`:
  title: string, body: string (markdown), imageUrl: string, url: string,
  publishedAt: timestamp

Collection `education/{slug}`:
  title: string, summary: string, body: string (markdown), order: number,
  sources: [{label,url}], quiz?: [{question, options[], answer, explanation}]
Bila koleksi ini kosong, tampilkan materi bawaan dari GET /api/education.

Dokumen `settings/news` (saringan berita media, diterapkan web dan app):
  keywords: string[] (kosong = ["banjir"]), hiddenUrls: string[], hiddenSources: string[]
  Ambil berita lewat GET /api/news?q=<kata,kata> lalu buang yang disembunyikan.

Collection `admins/{uid}`: penanda akun admin (lihat firestore.rules).

## RANCANGAN, BELUM DIPAKAI: Giliran Jemput
Demo /jemput saat ini menyimpan keadaan di memori server (/api/jemput) dan TIDAK menulis ke Firestore.
Bentuk di bawah hanya rancangan bila nanti dipindah ke Firestore.

Collection `households/{houseId}`:
  siteId: string (titik/kamera yang mengawasi), label: string, floorCm: number (tinggi lantai dari tanda acuan),
  people: [{ id, name, needs: string, vulnerable: boolean, difficulty: 1-3, pickupSeconds: number }],
  stickerCode: string (isi QR di pintu)

Collection `pickups/{personId}`:
  houseId: string, siteId: string,
  status: "waiting" | "escalated_sar" | "claimed" | "picked_up" | "arrived" | "verified" | "refused" | "not_found",
  helperUid: string | null, round: number, declined: string[],
  broadcastAt, claimedAt?, pickedAt?, arrivedAt?, verifiedAt?: timestamp
  (arrived = kuning, verified = hijau; refused/not_found = merah, tidak pernah dianggap aman)
