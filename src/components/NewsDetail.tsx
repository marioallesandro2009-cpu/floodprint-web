"use client";

import Link from "next/link";
import Markdown from "react-markdown";
import { useCollection } from "@/lib/data";
import { formatTime } from "@/lib/levels";

export default function NewsDetail({ id }: { id: string }) {
  const { data, loading, error } = useCollection("news");
  const post = data?.find((item) => item.id === id);

  if (loading) return <p className="card">Memuat berita…</p>;
  if (error) return <p className="card text-level-red">{error}</p>;
  if (!post) return <p className="card">Berita tidak ditemukan.</p>;

  return (
    <article className="mx-auto max-w-2xl space-y-4">
      <Link href="/berita" className="btn-soft">
        ← Semua berita
      </Link>
      <div className="card">
        <h1 className="title">{post.title}</h1>
        <p className="mt-1 text-sm text-muted">{formatTime(post.publishedAt)}</p>
        {/^https?:\/\//.test(post.imageUrl) && (
          // eslint-disable-next-line @next/next/no-img-element -- host gambar bebas diisi admin
          <img src={post.imageUrl} alt="" className="mt-4 w-full rounded-2xl" />
        )}
        <div className="prose-id">
          <Markdown>{post.body}</Markdown>
        </div>
        {/^https?:\/\//.test(post.url) && (
          <a href={post.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
            Baca sumber
          </a>
        )}
      </div>
    </article>
  );
}
