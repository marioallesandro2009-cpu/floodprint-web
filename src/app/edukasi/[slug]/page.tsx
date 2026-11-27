import type { Metadata } from "next";
import { EducationArticle } from "@/components/Education";
import { getEducation } from "@/lib/education";

export const metadata: Metadata = { title: "Edukasi banjir" };

// Materi bawaan dibuat statis; materi baru dari admin dirender saat diminta.
export function generateStaticParams() {
  return getEducation().map(({ slug }) => ({ slug }));
}

export default async function EducationDetail({ params }: PageProps<"/edukasi/[slug]">) {
  const { slug } = await params;
  return <EducationArticle slug={decodeURIComponent(slug)} builtin={getEducation()} />;
}
