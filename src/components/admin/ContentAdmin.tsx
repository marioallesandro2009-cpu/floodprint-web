"use client";

import { removeDoc, saveDoc, useCollection } from "@/lib/data";
import { formatTime, LEVELS, noData } from "@/lib/levels";
import type { EducationItem } from "@/lib/types";
import LevelBadge from "@/components/LevelBadge";
import Crud, { type Values } from "./Crud";
import { formatQuiz, formatSources, parseQuiz, parseSources, slugify } from "./format";
import LocateButton from "./LocateButton";
import { fromLocalInput, toLocalInput } from "./time";

export function SitesAdmin() {
  const { data, loading, error } = useCollection("sites");
  const all = data ?? [];

  return (
    <Crud
      heading="Titik pantau"
      loading={loading}
      error={error}
      empty="Belum ada titik pantau."
      fields={[
        { key: "name", label: "Nama titik", required: true },
        { key: "address", label: "Alamat", type: "textarea" },
        { key: "lat", label: "Lintang (latitude)", type: "number" },
        { key: "lng", label: "Bujur (longitude)", type: "number" },
      ]}
      formExtra={(fill) => <LocateButton onFill={fill} />}
      rows={all.map((s) => ({
        id: s.id,
        title: s.name,
        detail: `ID alat: ${s.id} · ${s.address || "Lokasi belum diatur"}`,
        badge: noData(s) ? <span className="text-sm text-muted">Belum ada data</span> : <LevelBadge level={s.status} />,
      }))}
      valuesFor={(id) => {
        const s = all.find((item) => item.id === id);
        return { name: s?.name ?? "", address: s?.address ?? "", lat: String(s?.lat || ""), lng: String(s?.lng || "") };
      }}
      onSave={(id, v) => {
        const old = all.find((item) => item.id === id);
        return saveDoc("sites", id, {
          name: v.name,
          address: v.address,
          lat: Number(v.lat),
          lng: Number(v.lng),
          status: old?.status ?? ("green" satisfies keyof typeof LEVELS),
          updatedAt: Date.now(),
        });
      }}
      onDelete={(id) => removeDoc("sites", id)}
    />
  );
}

export function NewsAdmin() {
  const { data, loading, error } = useCollection("news");
  const all = data ?? [];

  return (
    <Crud
      heading="Berita"
      loading={loading}
      error={error}
      empty="Belum ada berita dari tim."
      fields={[
        { key: "title", label: "Judul", required: true },
        { key: "publishedAt", label: "Waktu terbit", type: "datetime-local", required: true },
        { key: "imageUrl", label: "Tautan gambar (boleh kosong)", type: "url" },
        { key: "url", label: "Tautan sumber (boleh kosong)", type: "url" },
        { key: "body", label: "Isi (markdown)", type: "textarea", required: true },
      ]}
      rows={all.map((n) => ({ id: n.id, title: n.title, detail: formatTime(n.publishedAt) }))}
      valuesFor={(id) => {
        const n = all.find((item) => item.id === id);
        return {
          title: n?.title ?? "",
          publishedAt: toLocalInput(n ? n.publishedAt : Date.now()),
          imageUrl: n?.imageUrl ?? "",
          url: n?.url ?? "",
          body: n?.body ?? "",
        };
      }}
      onSave={(id, v: Values) =>
        saveDoc("news", id, {
          title: v.title,
          body: v.body,
          imageUrl: v.imageUrl,
          url: v.url,
          publishedAt: fromLocalInput(v.publishedAt) ?? Date.now(),
        })
      }
      onDelete={(id) => removeDoc("news", id)}
    />
  );
}

export function EducationAdmin({ builtin }: { builtin: EducationItem[] }) {
  const { data, loading, error } = useCollection("education");
  const all = data ?? [];

  const copyBuiltin = () =>
    Promise.all(builtin.map(({ slug, ...item }, i) => saveDoc("education", slug, { ...item, order: i + 1 })));

  return (
    <div className="space-y-4">
      {!loading && !error && !all.length && (
        <div className="card">
          <p>Pengunjung sedang melihat {builtin.length} materi bawaan. Salin dulu agar bisa diubah atau dihapus.</p>
          <button type="button" className="btn mt-3" onClick={() => void copyBuiltin()}>
            Salin materi bawaan
          </button>
        </div>
      )}
      <Crud
        heading="Edukasi"
        loading={loading}
        error={error}
        empty="Belum ada materi buatan admin."
        fields={[
          { key: "title", label: "Judul", required: true },
          { key: "order", label: "Urutan", type: "number", required: true },
          { key: "summary", label: "Ringkasan", type: "textarea", required: true },
          { key: "body", label: "Isi (markdown)", type: "textarea" },
          { key: "sources", label: "Sumber", type: "textarea", help: "Satu per baris: Nama sumber | https://…" },
          {
            key: "quiz",
            label: "Kuis (boleh kosong)",
            type: "textarea",
            help: "Pertanyaan di baris pertama, lalu pilihan diawali - (jawaban benar diawali *), lalu = penjelasan.\nPisahkan soal dengan satu baris kosong.",
          },
        ]}
        rows={all.map((e) => ({
          id: e.id,
          title: e.title,
          detail: `Urutan ${e.order}${e.quiz ? ` · kuis ${e.quiz.length} soal` : ""}`,
        }))}
        valuesFor={(id) => {
          const e = all.find((item) => item.id === id);
          return {
            title: e?.title ?? "",
            order: String(e?.order ?? all.length + 1),
            summary: e?.summary ?? "",
            body: e?.body ?? "",
            sources: formatSources(e?.sources ?? []),
            quiz: formatQuiz(e?.quiz ?? []),
          };
        }}
        onSave={(id, v) => {
          const key = id ?? slugify(v.title);
          if (!id && all.some((item) => item.id === key)) throw new Error("Judul itu sudah dipakai materi lain.");
          return saveDoc("education", key, {
            title: v.title,
            order: Number(v.order),
            summary: v.summary,
            body: v.body,
            sources: parseSources(v.sources),
            quiz: parseQuiz(v.quiz),
          });
        }}
        onDelete={(id) => removeDoc("education", id)}
      />
    </div>
  );
}
