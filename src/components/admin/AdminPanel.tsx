"use client";

import Link from "next/link";
import { useState } from "react";
import { login, logout, useAdmin } from "@/lib/data";
import type { EducationItem } from "@/lib/types";
import AlertsAdmin from "./AlertsAdmin";
import MediaAdmin from "./MediaAdmin";
import { EducationAdmin, NewsAdmin, SitesAdmin } from "./ContentAdmin";

const TABS = ["Peringatan", "Titik", "Berita", "Media", "Edukasi"] as const;

function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="card mx-auto max-w-sm space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        setError("");
        try {
          await login(String(form.get("email")), String(form.get("password")));
        } catch {
          setError("Email atau kata sandi salah.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h1 className="title">Masuk admin</h1>
      <label className="block text-sm font-semibold text-muted">
        Email
        <input name="email" type="email" required autoComplete="username" className="field" />
      </label>
      <label className="block text-sm font-semibold text-muted">
        Kata sandi
        <input name="password" type="password" required autoComplete="current-password" className="field" />
      </label>
      {error && (
        <p role="alert" className="text-level-red">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className="btn w-full">
        Masuk
      </button>
    </form>
  );
}

export default function AdminPanel({ builtin }: { builtin: EducationItem[] }) {
  const { data: admin, loading } = useAdmin();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Peringatan");

  if (loading) return <p className="card">Memuat…</p>;
  if (!admin) return <LoginForm />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="title">Admin</h1>
          <p className="text-sm text-muted">{admin.email}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/kamera" className="btn-soft">
            Kamera pemantau
          </Link>
          <button type="button" className="btn-soft" onClick={() => void logout()}>
            Keluar
          </button>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto rounded-full bg-dark p-1">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
            className={`chip flex-1 !px-2 ${tab === name ? "bg-primary text-white" : "text-white"}`}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === "Peringatan" && <AlertsAdmin />}
      {tab === "Titik" && <SitesAdmin />}
      {tab === "Berita" && <NewsAdmin />}
      {tab === "Media" && <MediaAdmin />}
      {tab === "Edukasi" && <EducationAdmin builtin={builtin} />}
    </div>
  );
}
