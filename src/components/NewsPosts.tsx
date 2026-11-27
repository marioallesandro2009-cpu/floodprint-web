"use client";

import { useCollection } from "@/lib/data";
import type { NewsPost } from "@/lib/types";
import Tile, { type Story } from "./Tile";

export const postStory = (post: NewsPost): Story => ({
  key: post.id,
  title: post.title,
  href: `/berita/${post.id}`,
  time: post.publishedAt,
  image: post.imageUrl,
  source: "FLOODPRINT",
});

export default function NewsPosts({ search = "" }: { search?: string }) {
  const { data, loading, error } = useCollection("news");

  if (loading) return <p className="card">Memuat berita…</p>;
  if (error) return <p className="card text-level-red">{error}</p>;
  const posts = (data ?? []).filter((p) => `${p.title} ${p.body}`.toLowerCase().includes(search.toLowerCase()));
  if (!posts.length) return <p className="card">Belum ada berita dari tim{search && " yang cocok"}.</p>;

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => (
        <li key={post.id}>
          <Tile story={postStory(post)} />
        </li>
      ))}
    </ul>
  );
}
