import type { Metadata } from "next";
import NewsList from "@/components/NewsList";
import NewsPosts from "@/components/NewsPosts";
import { NEWS_SOURCES } from "@/config/news-sources";

export const metadata: Metadata = { title: "Berita" };

export default async function NewsPage({ searchParams }: PageProps<"/berita">) {
  const { q } = await searchParams;
  const search = typeof q === "string" ? q : "";

  return (
    <div className="space-y-10">
      {search && <p>Hasil pencarian untuk “{search}”</p>}
      <section>
        <h1 className="title mb-4">Berita FLOODPRINT</h1>
        <NewsPosts search={search} />
      </section>
      <section>
        <h2 className="section-title mb-4">Dari media</h2>
        <NewsList search={search} />
      </section>
      <section className="card">
        <h2 className="section-title mb-3">Sumber berita</h2>
        <p className="mb-3 text-sm text-muted">
          Judul, waktu, dan gambar kecil diambil dari RSS media berikut. Isi lengkap dibaca di situs masing-masing.
        </p>
        <ul className="flex flex-wrap gap-2">
          {NEWS_SOURCES.map(({ name, url }) => (
            <li key={name}>
              <a href={new URL(url).origin.replace(/\/\/(rss|feed)\./, "//www.")} target="_blank" rel="noopener noreferrer" className="btn-soft">
                {name}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
