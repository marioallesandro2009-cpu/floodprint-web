import Link from "next/link";

const STEPS = [
  { title: "Pantau air", text: "Tinggi air saluran dibaca dan statusnya tampil: Aman, Waspada, atau Bahaya." },
  { title: "Hitung mundur per rumah", text: "Tiap rumah punya sisa waktu sendiri, sesuai tinggi lantai dan kemampuan penghuninya." },
  { title: "Jemput sampai aman", text: "Relawan memindai kode di rumah dan titik kumpul. Petugas yang menyatakan warga aman." },
];

/** Pembuka beranda: apa itu FloodPrint dan untuk apa. */
export default function Intro() {
  return (
    <section aria-label="Tentang FloodPrint" className="bleed relative overflow-hidden bg-dark text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="text-center md:text-left">
            <h1 className="text-5xl font-extrabold leading-none tracking-tighter sm:text-7xl">
              Flood<span className="text-accent">Print</span>
            </h1>
            <p className="font-serif mt-2 text-3xl italic text-accent sm:text-4xl">until everyone is safe.</p>
            <p className="mx-auto mt-5 max-w-xl text-base md:mx-0 leading-7 text-white/85 sm:text-lg">
              Peringatan banjir saja tidak bisa menggendong nenek menuruni tangga. FloodPrint memantau air di saluran, lalu mengatur giliran jemput untuk warga yang tidak bisa lari:
              lansia, ibu hamil, balita, dan penyandang disabilitas.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link href="/jemput" className="rounded-full bg-white px-6 py-2.5 font-bold text-dark transition-colors hover:bg-tint">
                Coba Giliran Jemput
              </Link>
              <Link href="/peringatan" className="rounded-full border border-white/40 px-6 py-2.5 font-bold transition-colors hover:bg-white/10">
                Lihat peringatan
              </Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="Logo FloodPrint" className="order-first mx-auto h-28 w-auto rounded-3xl bg-white p-3 md:order-none md:h-52 md:p-5" />
        </div>

        <ol className="mt-10 grid gap-3 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-2xl border border-white/15 bg-white/5 p-4">
              <p className="flex items-center gap-3 font-bold">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm text-white">{i + 1}</span>
                {step.title}
              </p>
              <p className="mt-2 text-sm leading-6 text-white/75">{step.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-white/60">Tim Bulu Rebus · IIT Challenge 2026 · Prototipe: demo Giliran Jemput memakai tinggi air simulasi.</p>
      </div>
    </section>
  );
}
