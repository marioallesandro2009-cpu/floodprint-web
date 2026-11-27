import type { QuizQuestion, SourceLink } from "@/lib/types";

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || `materi-${Date.now()}`;

export const formatSources = (sources: SourceLink[]) => sources.map((s) => `${s.label} | ${s.url}`).join("\n");

export function parseSources(text: string): SourceLink[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const cut = line.lastIndexOf("|");
      return cut < 0
        ? { label: line, url: "" }
        : { label: line.slice(0, cut).trim(), url: line.slice(cut + 1).trim() };
    });
}

export const formatQuiz = (quiz: QuizQuestion[]) =>
  quiz
    .map((q) =>
      [q.question, ...q.options.map((o, i) => `${i === q.answer ? "*" : "-"} ${o}`), `= ${q.explanation}`].join("\n"),
    )
    .join("\n\n");

export function parseQuiz(text: string): QuizQuestion[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.split("\n").map((line) => line.trim()).filter(Boolean))
    .filter((lines) => lines.length)
    .map(([question, ...rest], n) => {
      const choices = rest.filter((line) => /^[-*]/.test(line));
      const answer = choices.findIndex((line) => line.startsWith("*"));
      if (choices.length < 2 || answer < 0) {
        throw new Error(`Soal kuis ${n + 1}: butuh minimal 2 pilihan dan satu diawali *.`);
      }
      return {
        question,
        options: choices.map((line) => line.slice(1).trim()),
        answer,
        explanation: rest.find((line) => line.startsWith("="))?.slice(1).trim() ?? "",
      };
    });
}
