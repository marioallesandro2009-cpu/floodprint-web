import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { EducationItem } from "./types";

const DIR = path.join(process.cwd(), "content", "education");

export function getEducation(): EducationItem[] {
  return fs
    .readdirSync(DIR)
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(DIR, file), "utf8"));
      return {
        order: Number(data.order ?? 99),
        item: {
          slug: file.replace(/\.md$/, ""),
          title: String(data.title),
          summary: String(data.summary),
          body: content.trim(),
          sources: data.sources ?? [],
          ...(data.quiz ? { quiz: data.quiz } : {}),
        } as EducationItem,
      };
    })
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}
