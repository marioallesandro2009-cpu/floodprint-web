"use client";

import { useState } from "react";
import type { QuizQuestion } from "@/lib/types";

export default function Quiz({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const done = Object.keys(answers).length === questions.length;
  const score = questions.filter((q, i) => answers[i] === q.answer).length;

  return (
    <div className="space-y-4">
      {questions.map((q, i) => {
        const chosen = answers[i];
        const answered = chosen !== undefined;
        return (
          <fieldset key={q.question} className="card">
            <legend className="sr-only">Soal {i + 1}</legend>
            <p className="font-bold text-ink">
              {i + 1}. {q.question}
            </p>
            <div className="mt-3 space-y-2">
              {q.options.map((option, j) => {
                const correct = answered && j === q.answer;
                const wrong = answered && j === chosen && j !== q.answer;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={answered}
                    onClick={() => setAnswers((a) => ({ ...a, [i]: j }))}
                    className={`block w-full rounded-xl border-2 px-4 py-2 text-left ${
                      correct
                        ? "border-level-green bg-level-green/10 font-semibold"
                        : wrong
                          ? "border-level-red bg-level-red/10"
                          : "border-tint enabled:hover:bg-tint"
                    }`}
                  >
                    {correct && "✓ "}
                    {wrong && "✗ "}
                    {option}
                  </button>
                );
              })}
            </div>
            {answered && (
              <p className="mt-3 text-sm">
                <strong>{chosen === q.answer ? "Benar." : "Belum tepat."}</strong> {q.explanation}
              </p>
            )}
          </fieldset>
        );
      })}
      {done && (
        <div className="card text-center" aria-live="polite">
          <p className="text-xl font-extrabold text-ink">
            Skor kamu: {score} dari {questions.length}
          </p>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="mt-3 bg-primary px-5 py-2 text-lg font-bold text-white"
          >
            Ulangi kuis
          </button>
        </div>
      )}
    </div>
  );
}
