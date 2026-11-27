"use client";

import { useState, type ReactNode } from "react";

export interface Field {
  key: string;
  label: string;
  type?: "text" | "number" | "textarea" | "select" | "datetime-local" | "checkbox" | "url";
  options?: { value: string; label: string }[];
  required?: boolean;
  help?: string;
}

export type Values = Record<string, string>;

export interface Row {
  id: string;
  title: string;
  detail: string;
  badge?: ReactNode;
}

/** Daftar + formulir tambah/ubah + hapus. Semua nilai formulir berupa teks. */
export default function Crud({
  heading,
  fields,
  rows,
  loading,
  error,
  empty,
  valuesFor,
  onSave,
  onDelete,
  formExtra,
}: {
  heading: string;
  fields: Field[];
  rows: Row[];
  loading: boolean;
  error: string | null;
  empty: string;
  valuesFor: (id: string | null) => Values;
  onSave: (id: string | null, values: Values) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  formExtra?: (fill: (patch: Values) => void) => ReactNode;
}) {
  const [form, setForm] = useState<{ id: string | null; values: Values } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setProblem("");
    try {
      await action();
      setForm(null);
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  const set = (key: string, value: string) => setForm((f) => f && { ...f, values: { ...f.values, [key]: value } });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{heading}</h2>
        {!form && (
          <button type="button" className="btn" onClick={() => setForm({ id: null, values: valuesFor(null) })}>
            + Tambah
          </button>
        )}
      </div>

      {problem && (
        <p role="alert" className="card mb-3 text-level-red">
          {problem}
        </p>
      )}

      {form && (
        <form
          className="card mb-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => onSave(form.id, form.values));
          }}
        >
          <p className="font-bold sm:col-span-2">{form.id ? "Ubah data" : "Data baru"}</p>
          {fields.map(({ key, label, type = "text", options, required, help }) => {
            const value = form.values[key] ?? "";
            const common = { id: key, name: key, required, className: "field" };
            return (
              <div key={key} className={type === "textarea" ? "sm:col-span-2" : ""}>
                <label htmlFor={key} className="text-sm font-semibold text-muted">
                  {label}
                </label>
                {type === "textarea" ? (
                  <textarea {...common} rows={5} value={value} onChange={(e) => set(key, e.target.value)} />
                ) : type === "select" ? (
                  <select {...common} value={value} onChange={(e) => set(key, e.target.value)}>
                    {options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : type === "checkbox" ? (
                  <input
                    id={key}
                    type="checkbox"
                    className="mt-3 block size-5 accent-primary"
                    checked={value === "1"}
                    onChange={(e) => set(key, e.target.checked ? "1" : "")}
                  />
                ) : (
                  <input
                    {...common}
                    type={type}
                    step={type === "number" ? "any" : undefined}
                    value={value}
                    onChange={(e) => set(key, e.target.value)}
                  />
                )}
                {help && <p className="mt-1 whitespace-pre-line text-xs text-muted">{help}</p>}
              </div>
            );
          })}
          {formExtra?.((patch) => setForm((f) => f && { ...f, values: { ...f.values, ...patch } }))}
          <div className="flex gap-3 sm:col-span-2">
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan"}
            </button>
            <button type="button" className="btn-soft" onClick={() => setForm(null)}>
              Batal
            </button>
          </div>
        </form>
      )}

      {loading && <p className="card">Memuat data…</p>}
      {error && <p className="card text-level-red">{error}</p>}
      {!loading && !error && !rows.length && <p className="card">{empty}</p>}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="card flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              {row.badge}
              <p className="font-semibold">{row.title}</p>
              <p className="text-sm text-muted">{row.detail}</p>
            </div>
            <button
              type="button"
              className="btn-soft"
              onClick={() => {
                setForm({ id: row.id, values: valuesFor(row.id) });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              Ubah
            </button>
            <button
              type="button"
              className="btn-soft !text-level-red"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Hapus "${row.title}"? Tidak bisa dibatalkan.`)) void run(() => onDelete(row.id));
              }}
            >
              Hapus
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
