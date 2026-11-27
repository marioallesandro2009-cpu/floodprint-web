export default function Footer() {
  return (
    <footer className="relative mt-20 overflow-hidden border-t border-line bg-white">
      <p className="mx-auto max-w-6xl px-4 py-9 pr-36 text-sm text-muted">
        <strong className="text-ink">FloodPrint</strong> · Tim Bulu Rebus, SMK Strada Jakarta dan SMA Tarsisius 1 · IIT Challenge 2026. Dalam keadaan darurat, ikuti arahan BPBD.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element -- logo besar yang sengaja terpotong */}
      <img src="/logo.svg" alt="" className="pointer-events-none absolute -bottom-8 -right-6 h-36 w-auto" />
    </footer>
  );
}
