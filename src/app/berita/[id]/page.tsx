import type { Metadata } from "next";
import NewsDetail from "@/components/NewsDetail";

export const metadata: Metadata = { title: "Berita" };

export default async function NewsPostPage({ params }: PageProps<"/berita/[id]">) {
  const { id } = await params;
  return <NewsDetail id={decodeURIComponent(id)} />;
}
