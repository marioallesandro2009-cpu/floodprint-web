import type { Metadata } from "next";
import Jemput from "@/components/jemput/Jemput";

export const metadata: Metadata = { title: "Giliran Jemput", robots: { index: false } };

// ?view=rt (papan RT, laptop) · ?view=helper&name=Sari (HP penolong) · ?view=shelter (titik kumpul)
export default async function JemputPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return <Jemput view={one(params.view)} name={one(params.name)} />;
}
