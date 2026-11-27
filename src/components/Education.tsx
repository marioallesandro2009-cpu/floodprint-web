"use client";

import Link from "next/link";
import Markdown from "react-markdown";
import { useCollection } from "@/lib/data";
import type { EducationItem } from "@/lib/types";
import Quiz from "./Quiz";

/** Materi dari admin; selama admin belum punya satu pun, tampilkan materi bawaan. */
function useEducation(builtin: EducationItem[]) {
  const { data, loading } = useCollection("education");
  return { loading, items: data?.length ? data : builtin };
}

export function EducationList({ builtin }: { builtin: EducationItem[] }) {
  const { items, loading } = useEducation(builtin);
  if (loading) return <p className="card">Memuat materi…</p>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <li key={item.slug}>
          <Link href={`/edukasi/${item.slug}`} className="card block h-full">
            <h2 className="font-semibold">{item.title}</h2>
            <p className="mt-1 text-sm leading-6 text-muted">{item.summary}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function EducationArticle({ slug, builtin }: { slug: string; builtin: EducationItem[] }) {
  const { items, loading } = useEducation(builtin);
  const item = items.find((entry) => entry.slug === slug);
  if (loading) return <p className="card">Memuat materi…</p>;
  if (!item) return <p className="card">Materi tidak ditemukan.</p>;

  return (
    <article className="mx-auto max-w-2xl space-y-4">
      <Link href="/edukasi" className="btn-soft">
        ← Semua topik
      </Link>
      <div className="card">
        <h1 className="title">{item.title}</h1>
        <div className="prose-id">
          {/* Di halaman kuis, soal ditampilkan interaktif, bukan dari teks markdown. */}
          <Markdown>{item.quiz ? item.summary : item.body}</Markdown>
        </div>
      </div>
      {item.quiz && <Quiz key={item.slug} questions={item.quiz} />}
      {item.sources.length > 0 && (
        <section className="card">
          <h2 className="font-bold">Sumber</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {item.sources.map((source) => (
              <li key={source.label}>
                {/^https?:\/\//.test(source.url) ? (
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className="break-words text-primary underline">
                    {source.label}
                  </a>
                ) : (
                  source.label
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
