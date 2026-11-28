import type { Metadata } from "next";
import KameraMonitor from "@/components/KameraMonitor";

export const metadata: Metadata = { title: "Kamera pemantau", robots: { index: false } };

export default function KameraPage() {
  return <KameraMonitor />;
}
