import { XMLParser } from "fast-xml-parser";
import { NEWS_CACHE_SECONDS, NEWS_SOURCES } from "@/config/news-sources";
import type { NewsItem } from "./types";

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

// Hanya judul, sumber, tanggal, thumbnail, dan tautan yang diambil. Isi artikel tidak disalin.
type RawItem = Record<string, unknown>;

function text(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (value && typeof value === "object" && "#text" in value) return text((value as RawItem)["#text"]);
  return "";
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] !== "#") return NAMED[code.toLowerCase()] ?? match;
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
}

function httpUrl(value: string): string | undefined {
  try {
    const url = new URL(decodeEntities(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function imageOf(item: RawItem): string | undefined {
  for (const key of ["enclosure", "media:content", "media:thumbnail"]) {
    const node = [item[key]].flat()[0] as RawItem | undefined;
    const url = node ? httpUrl(text(node["@_url"])) : undefined;
    if (url) return url;
  }
  const inline = /<img[^>]+src="([^"]+)"/i.exec(text(item.description));
  return httpUrl(text(item.img)) ?? (inline ? httpUrl(inline[1]) : undefined);
}

export function parseFeed(xml: string, source: string): NewsItem[] {
  const items = [parser.parse(xml)?.rss?.channel?.item ?? []].flat() as RawItem[];
  return items.flatMap((item) => {
    const title = decodeEntities(text(item.title));
    const url = httpUrl(text(item.link));
    if (!title || !url) return [];
    const date = new Date(text(item.pubDate));
    const imageUrl = imageOf(item);
    return [
      {
        title,
        source,
        url,
        publishedAt: Number.isNaN(date.getTime()) ? null : date.toISOString(),
        ...(imageUrl ? { imageUrl } : {}),
      },
    ];
  });
}

let cache: { at: number; items: NewsItem[] } | null = null;

export async function getNews(): Promise<NewsItem[]> {
  if (cache && Date.now() - cache.at < NEWS_CACHE_SECONDS * 1000) return cache.items;

  const results = await Promise.allSettled(
    NEWS_SOURCES.map(async ({ name, url }) => {
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; FloodprintHub/1.0)" },
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      return parseFeed(await response.text(), name);
    }),
  );

  const items = results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

  // Bila semua sumber gagal, pakai cache lama daripada menyimpan daftar kosong.
  if (results.every((result) => result.status === "rejected")) {
    if (cache) return cache.items;
    throw new Error("Semua sumber berita gagal diakses");
  }

  cache = { at: Date.now(), items };
  return items;
}
