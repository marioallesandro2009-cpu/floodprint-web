"use client";

import { useState } from "react";
import { NEWS_SOURCES } from "@/config/news-sources";
import { saveDoc } from "@/lib/data";
import { formatTime } from "@/lib/levels";
import { useMatchedNews } from "@/lib/media";

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

/** Admin menentukan berita media mana yang tampil: kata kunci, media, dan per berita. */
export default function MediaAdmin() {
  const { items, loading, keywords, hiddenUrls, hiddenSources } = useMatchedNews();
  const [problem, setProblem] = useState("");

  const save = (patch: object) => {
    setProblem("");
    saveDoc("settings", "news", { keywords, hiddenUrls, hiddenSources, ...patch }).catch(() =>
      setProblem("Gagal menyimpan."),
    );
  };

  return (
    <div className="space-y-4">
      {problem && (
        <p role="alert" className="card text-level-red">
          {problem}
        </p>
      )}
      <form
        key={keywords.join(",")}
        className="card"
        onSubmit={(event) => {
          event.preventDefault();
          const text = String(new FormData(event.currentTarget).get("keywords"));
          save({ keywords: text.split(",").map((word) => word.trim().toLowerCase()).filter(Boolean) });
        }}
      >
        <label className="block text-sm font-semibold">
          Kata kunci (pisahkan dengan koma). Berita tampil bila judulnya memuat salah satu.
          <input name="keywords" defaultValue={keywords.join(", ")} className="field" />
        </label>
        <p className="mt-1 text-xs text-muted">Dikosongkan = kembali ke “banjir”.</p>
        <button type="submit" className="btn mt-3">
          Simpan kata kunci
        </button>
      </form>

      <fieldset className="card">
        <legend className="px-1 font-bold">Media yang ditampilkan</legend>
        <div className="flex flex-wrap gap-4">
          {NEWS_SOURCES.map(({ name }) => (
            <label key={name} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={!hiddenSources.includes(name)}
                onChange={() => save({ hiddenSources: toggle(hiddenSources, name) })}
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>

      <h2 className="section-title">Berita yang cocok</h2>
      {loading && <p className="card">Memuat berita…</p>}
      {!loading && !items && <p className="card">Berita media sedang tidak bisa dimuat.</p>}
      {items?.length === 0 && <p className="card">Tidak ada berita yang cocok dengan kata kunci.</p>}
      <ul className="space-y-2">
        {items?.map((item) => {
          const hidden = hiddenUrls.includes(item.url);
          const sourceOff = hiddenSources.includes(item.source);
          return (
            <li key={item.url} className="card flex flex-wrap items-center gap-3">
              <div className={`min-w-48 flex-1 ${hidden || sourceOff ? "opacity-50" : ""}`}>
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
                  {item.title}
                </a>
                <p className="text-sm text-muted">
                  {item.source} · {formatTime(item.publishedAt)}
                  {sourceOff ? " · media dimatikan" : hidden ? " · disembunyikan" : ""}
                </p>
              </div>
              <button type="button" className="btn-soft" onClick={() => save({ hiddenUrls: toggle(hiddenUrls, item.url).slice(-200) })}>
                {hidden ? "Tampilkan" : "Sembunyikan"}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
