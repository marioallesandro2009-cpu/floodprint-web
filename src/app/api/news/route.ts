import { NEWS_CACHE_SECONDS, NEWS_KEYWORDS } from "@/config/news-sources";
import { getNews } from "@/lib/rss";

// GET /api/news            -> berita yang judulnya memuat "banjir"
// GET /api/news?q=a,b      -> berita yang judulnya memuat salah satu kata (dipakai saringan admin)
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "")
    .slice(0, 200)
    .split(",")
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
  const words = query.length ? query : NEWS_KEYWORDS;
  const headers = { "Access-Control-Allow-Origin": "*" };

  try {
    const items = await getNews();
    const filtered = items.filter((item) => words.some((word) => item.title.toLowerCase().includes(word)));

    return Response.json(filtered.slice(0, 60), {
      headers: {
        ...headers,
        "Cache-Control": `public, s-maxage=${NEWS_CACHE_SECONDS}, stale-while-revalidate=${NEWS_CACHE_SECONDS}`,
      },
    });
  } catch {
    return Response.json({ error: "Sumber berita sedang tidak bisa diakses." }, { status: 502, headers });
  }
}
