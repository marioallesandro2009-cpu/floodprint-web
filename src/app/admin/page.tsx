import type { Metadata } from "next";
import AdminPanel from "@/components/admin/AdminPanel";
import { getEducation } from "@/lib/education";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminPage() {
  return <AdminPanel builtin={getEducation()} />;
}
