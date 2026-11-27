import type { Cause, Level } from "./types";

// Kelas ditulis utuh agar terbaca oleh Tailwind.
export const LEVELS: Record<
  Level,
  { label: string; bg: string; on: string; text: string; border: string; rank: number; headline: string; advice: string[] }
> = {
  green: {
    label: "Aman",
    bg: "bg-level-green",
    on: "text-white",
    text: "text-level-green",
    border: "border-level-green",
    rank: 0,
    headline: "Semua titik terpantau aman",
    advice: [
      "Jaga saluran di sekitar rumah tetap bersih dari sampah dan lumpur.",
      "Jangan menutup selokan secara permanen agar mudah diperiksa dan dibersihkan.",
      "Siapkan tas siaga dan ketahui rute menuju tempat yang lebih tinggi.",
    ],
  },
  yellow: {
    label: "Waspada",
    bg: "bg-level-yellow",
    on: "text-black",
    text: "text-level-yellow",
    border: "border-level-yellow",
    rank: 1,
    headline: "Waspada: ada titik yang perlu diperhatikan",
    advice: [
      "Pantau informasi resmi, misalnya dari BPBD setempat.",
      "Pindahkan dokumen penting dan barang berharga ke tempat yang lebih tinggi.",
      "Laporkan ke petugas atau pengurus lingkungan agar saluran diperiksa.",
    ],
  },
  red: {
    label: "Bahaya",
    bg: "bg-level-red",
    on: "text-white",
    text: "text-level-red",
    border: "border-level-red",
    rank: 2,
    headline: "Bahaya: ada titik yang berisiko meluap",
    advice: [
      "Bersiap pindah ke tempat yang lebih tinggi dan ikuti arahan petugas.",
      "Matikan listrik bila ada instruksi pihak berwenang; jangan sentuh peralatan listrik saat berdiri di air.",
      "Jangan berjalan atau berkendara menerjang arus.",
    ],
  },
};

/** Belum pernah ada pembacaan dan tidak ada peringatan: jangan disebut "Aman". */
export const noData = (site: { status: Level; reading: unknown }) => !site.reading && site.status === "green";

export const CAUSES: Record<Cause, string> = {
  normal: "Kondisi normal",
  high_flow: "Debit air tinggi",
  blockage: "Saluran tersumbat",
};

const formatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

export function formatTime(value: number | string | null): string {
  if (value === null) return "Waktu tidak diketahui";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Waktu tidak diketahui" : `${formatter.format(date)} WIB`;
}
