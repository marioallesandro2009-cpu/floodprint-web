import type { Metadata } from "next";
import { EducationList } from "@/components/Education";
import { getEducation } from "@/lib/education";

export const metadata: Metadata = { title: "Edukasi banjir" };

export default function EducationPage() {
  return (
    <div>
      <h1 className="title mb-4">Edukasi banjir</h1>
      <EducationList builtin={getEducation()} />
    </div>
  );
}
