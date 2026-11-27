"use client";

import { useMediaNews } from "@/lib/media";
import Magazine from "./Magazine";

export default function NewsList({ search = "" }: { search?: string }) {
  const { items: all, loading } = useMediaNews();
  const items = all?.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()));

  if (loading) return <p className="card">Memuat berita…</p>;
  if (!items) return <p className="card">Berita sedang tidak bisa dimuat. Coba lagi nanti.</p>;
  if (!items.length) return <p className="card">Belum ada berita yang cocok.</p>;

  return (
    <Magazine
      stories={items.map((n) => ({ key: n.url, title: n.title, href: n.url, time: n.publishedAt, image: n.imageUrl, source: n.source }))}
    />
  );
}
