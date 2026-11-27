"use client";

import { useCollection } from "@/lib/data";
import { useMediaNews } from "@/lib/media";
import Magazine from "./Magazine";
import { postStory } from "./NewsPosts";
import type { Story } from "./Tile";

/** Tulisan tim lebih dulu, sisanya dari media. */
export default function HomeNews() {
  const { data } = useCollection("news");
  const { items: media, loading } = useMediaNews();

  const stories: Story[] = [
    ...(data ?? []).map(postStory),
    ...(media ?? []).map((n) => ({ key: n.url, title: n.title, href: n.url, time: n.publishedAt, image: n.imageUrl, source: n.source })),
  ].slice(0, 5);

  if (!stories.length) return <p className="text-muted">{loading ? "Memuat berita…" : "Belum ada berita."}</p>;
  return <Magazine stories={stories} />;
}
