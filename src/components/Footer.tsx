import Link from "next/link";
import { LINKS } from "@/lib/nav";

export default function Footer() {
  return (
    <footer className="mt-20 border-t-4 border-accent bg-dark text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-4 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" className="h-20 w-auto rounded-2xl bg-white p-2" />
        <p>
          <span className="block text-xl font-extrabold tracking-tight">
            Flood<span className="text-accent">Print</span>
          </span>
          <span className="block font-serif text-xl italic text-accent">until everyone is safe.</span>
        </p>
        <nav aria-label="Tautan bawah" className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-white/80">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="hover:text-white">
              {label}
            </Link>
          ))}
        </nav>
        <p className="max-w-xl text-sm text-white/60">Tim Bulu Rebus, SMK Strada Jakarta dan SMA Tarsisius 1 · IIT Challenge 2026. Dalam keadaan darurat, ikuti arahan BPBD.</p>
      </div>
    </footer>
  );
}
