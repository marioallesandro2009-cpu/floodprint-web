import type { Metadata } from "next";
import AlertList from "@/components/AlertList";

export const metadata: Metadata = { title: "Peringatan" };

export default function AlertsPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold text-navy">Peringatan</h1>
      <AlertList />
    </div>
  );
}
