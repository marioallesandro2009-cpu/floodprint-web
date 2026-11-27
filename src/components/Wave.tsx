/** Garis ombak dari logo, dipakai sebagai pemisah antarbagian. */
export default function Wave({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true" className={`bleed block h-10 ${className}`}>
      <path d="M0 0H1200V12C1050 52 900 46 700 24S300 0 0 44Z" fill="#e9f4fc" />
      <path d="M0 44C300 0 500 2 700 24S1050 52 1200 12" fill="none" stroke="#0b5aa8" strokeWidth="3" />
    </svg>
  );
}
