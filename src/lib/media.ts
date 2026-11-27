"use client";

import { useEffect, useState } from "react";
import { NEWS_KEYWORDS } from "@/config/news-sources";
import { useCollection } from "./data";
import type { NewsItem } from "./types";

/** Saringan berita media yang diatur admin (dokumen settings/news). */
export function useNewsFilter() {
  const { data, loading } = useCollection("settings");
  const saved = data?.find((item) => item.id === "news");
  return {
    loading,
    keywords: saved?.keywords.length ? saved.keywords : NEWS_KEYWORDS,
    hiddenUrls: saved?.hiddenUrls ?? [],
    hiddenSources: saved?.hiddenSources ?? [],
  };
}

/** Semua berita media yang cocok kata kunci, termasuk yang disembunyikan admin. */
export function useMatchedNews() {
  const filter = useNewsFilter();
  const url = filter.loading ? null : `/api/news?q=${encodeURIComponent(filter.keywords.join(","))}`;
  const [result, setResult] = useState<{ url: string; items: NewsItem[] | null } | null>(null);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((items: NewsItem[]) => setResult({ url, items }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ url, items: null });
      });
    return () => controller.abort();
  }, [url]);

  const loading = !url || result?.url !== url;
  return { ...filter, loading, items: loading ? null : result!.items };
}

/** Berita media untuk pengunjung. items === null setelah loading berarti gagal dimuat. */
export function useMediaNews() {
  const { items, loading, hiddenUrls, hiddenSources } = useMatchedNews();
  return {
    loading,
    items: items?.filter((n) => !hiddenUrls.includes(n.url) && !hiddenSources.includes(n.source)) ?? null,
  };
}
