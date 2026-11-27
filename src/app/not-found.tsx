import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card text-center">
      <h1 className="text-xl font-bold text-ink">Halaman tidak ditemukan</h1>
      <Link href="/" className="mt-2 inline-block font-semibold text-ink underline">
        Kembali ke Beranda
      </Link>
    </div>
  );
}
