// Daftar sumber RSS portal berita. Ganti, tambah, atau hapus baris di sini.
// Semua URL di bawah dicek mengembalikan XML RSS pada 26 November 2026.
export const NEWS_SOURCES: { name: string; url: string }[] = [
  { name: "CNN Indonesia", url: "https://www.cnnindonesia.com/nasional/rss" },
  { name: "CNBC Indonesia", url: "https://www.cnbcindonesia.com/news/rss" },
  { name: "Tempo", url: "https://rss.tempo.co/nasional" },
  { name: "Republika", url: "https://www.republika.co.id/rss" },
  { name: "Liputan6", url: "https://feed.liputan6.com/rss/news" },
  // ANTARA punya RSS (https://www.antaranews.com/rss/terkini.xml), tetapi halaman beritanya
  // melarang pengambilan konten tanpa izin tertulis. Aktifkan hanya setelah mendapat izin.
];

/** Hanya berita yang judulnya memuat salah satu kata ini yang ditampilkan secara bawaan. */
export const NEWS_KEYWORDS = ["banjir"];

export const NEWS_CACHE_SECONDS = 600;
