import type { Metadata } from "next";
import Maket from "@/components/maket/Maket";
import MaketFilm from "@/components/maket/MaketFilm";
import { parseParams } from "@/lib/maket.mjs";

export const metadata: Metadata = { title: "Maket 3D", robots: { index: false } };

// ?level=0..1 · ?auto=1 · ?rekam=1 · ?label=0 · ?film=1 (film perakitan)
export default async function MaketPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const query = await searchParams;
  if (query.film === "1") return <MaketFilm manual={query.manual === "1"} />;
  const params = parseParams(query);
  return (
    <div className="space-y-4">
      <h1 className="title">Maket 3D</h1>
      <Maket key={JSON.stringify(params)} params={params} />
    </div>
  );
}
