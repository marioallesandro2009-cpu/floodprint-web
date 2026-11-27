import type { Metadata } from "next";
import AlertDetail from "@/components/AlertDetail";

export const metadata: Metadata = { title: "Detail peringatan" };

// Alamat ini juga menjadi deep link ke aplikasi Android: https://<domain>/alert/{alertId}
export default async function AlertPage({ params }: PageProps<"/alert/[id]">) {
  const { id } = await params;
  return <AlertDetail key={id} id={decodeURIComponent(id)} />;
}
