import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tentang" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-ink">Tentang FLOODPRINT</h1>
      <section className="card leading-7">
        <p>
          FLOODPRINT adalah alat peringatan dini saluran air tersumbat. Prototipenya memakai ESP32-C3, dua sensor
          ultrasonik HC-SR04, sensor inframerah (IR), serta panel LED dan buzzer.
        </p>
      </section>
      <section className="card leading-7">
        <h2 className="text-lg font-bold text-ink">Cara kerja dua sensor</h2>
        <p className="mt-2">
          Satu sensor dipasang di <strong>hulu</strong> (sebelum titik yang bisa tersumbat) dan satu di{" "}
          <strong>hilir</strong> (sesudahnya). Keduanya mengukur jarak ke permukaan air, lalu alat menghitung tinggi
          airnya.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <strong>Waspada:</strong> sensor IR mendeteksi sampah, selisih tinggi hulu dan hilir 1 cm atau lebih, atau
            air tinggal 5 cm dari sensor.
          </li>
          <li>
            <strong>Bahaya:</strong> selisih 2,5 cm atau lebih, atau air tinggal 3,5 cm dari sensor. Buzzer berbunyi.
          </li>
          <li>
            <strong>Aman:</strong> selain dua kondisi di atas.
          </li>
        </ul>
        <p className="mt-2">Lampu hijau, kuning, dan merah mengikuti status tersebut.</p>
        <p className="mt-2 text-sm text-muted">
          Angka di atas adalah ambang untuk maket prototipe, bukan ukuran untuk saluran sungguhan.
        </p>
      </section>
      <section className="card leading-7">
        <h2 className="text-lg font-bold text-ink">Tim Bulu Rebus</h2>
        <p className="mt-2">Dibuat untuk IIT Challenge 2026 oleh siswa dari:</p>
        <ul className="mt-1 list-disc pl-5">
          <li>SMK Strada Jakarta</li>
          <li>SMA Tarsisius 1</li>
        </ul>
      </section>
    </div>
  );
}
