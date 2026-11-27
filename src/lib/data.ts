"use client";

// Satu pintu data: Firestore bila dikonfigurasi, localStorage bila belum.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { Timestamp, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, setDoc } from "firebase/firestore";
import { getDb, getFirebaseAuth, isLocal } from "./firebase";
import type { Alert, EducationDoc, Level, NewsPost, NewsSettings, Site } from "./types";

export interface Loadable<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

export type Collections = { sites: Site; alerts: Alert; news: NewsPost; education: EducationDoc; settings: NewsSettings };
export type Name = keyof Collections;
type Raw = Record<string, unknown>;

const LOADING = { data: null, loading: true, error: null };
const ERROR_MESSAGE = "Gagal memuat data dari server. Coba muat ulang halaman.";
const TIME_KEYS = ["createdAt", "updatedAt", "resolvedAt", "publishedAt", "readingAt"];

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const time = (v: unknown): number | null =>
  typeof v === "number" ? v : v instanceof Timestamp ? v.toMillis() : null;
const level = (v: unknown): Level => (v === "red" || v === "yellow" ? v : "green");

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);

function reading(v: unknown): Site["reading"] {
  if (!v || typeof v !== "object") return null;
  const r = v as Raw;
  return { h1: num(r.h1), h2: num(r.h2), limit: num(r.limit), etaSeconds: typeof r.etaSeconds === "number" ? r.etaSeconds : null };
}

const PARSE: { [K in Name]: (id: string, d: Raw) => Collections[K] } = {
  sites: (id, d) => ({
    id,
    name: str(d.name, id),
    address: str(d.address),
    lat: num(d.lat),
    lng: num(d.lng),
    status: level(d.status),
    updatedAt: time(d.updatedAt),
    reading: reading(d.reading),
    readingAt: time(d.readingAt),
  }),
  alerts: (id, d) => ({
    id,
    siteId: str(d.siteId),
    siteName: str(d.siteName, "Lokasi tidak diketahui"),
    level: level(d.level),
    cause: d.cause === "blockage" || d.cause === "high_flow" ? d.cause : "normal",
    waterLevelCm: num(d.waterLevelCm),
    limitCm: num(d.limitCm),
    minutesToOverflow: typeof d.minutesToOverflow === "number" ? d.minutesToOverflow : null,
    message: str(d.message),
    createdAt: time(d.createdAt),
    resolvedAt: time(d.resolvedAt),
  }),
  news: (id, d) => ({
    id,
    title: str(d.title),
    body: str(d.body),
    imageUrl: str(d.imageUrl),
    url: str(d.url),
    publishedAt: time(d.publishedAt),
  }),
  settings: (id, d) => ({
    id,
    keywords: list(d.keywords),
    hiddenUrls: list(d.hiddenUrls),
    hiddenSources: list(d.hiddenSources),
  }),
  education: (id, d) => ({
    id,
    slug: id,
    title: str(d.title),
    summary: str(d.summary),
    body: str(d.body),
    order: num(d.order, 99),
    sources: Array.isArray(d.sources) ? (d.sources as EducationDoc["sources"]) : [],
    ...(Array.isArray(d.quiz) && d.quiz.length ? { quiz: d.quiz as EducationDoc["quiz"] } : {}),
  }),
};

const SORT: { [K in Name]: (a: Collections[K], b: Collections[K]) => number } = {
  sites: (a, b) => a.name.localeCompare(b.name),
  alerts: (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0),
  news: (a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0),
  education: (a, b) => a.order - b.order,
  settings: (a, b) => a.id.localeCompare(b.id),
};

// ---------------------------------------------------------------- lokal
const KEY = "floodprint-data-v3";
type LocalData = Record<Name, Record<string, Raw>>;
const localListeners = new Set<() => void>();
const notifyLocal = () => localListeners.forEach((listener) => listener());
let memory: LocalData | null = null;

function readLocal(): LocalData {
  if (memory) return memory;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return (memory = JSON.parse(saved) as LocalData);
  } catch {}
  // Mulai kosong: tidak ada data contoh.
  return (memory = { sites: {}, alerts: {}, news: {}, education: {}, settings: {} });
}

function writeLocal(next: LocalData) {
  memory = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

if (typeof window !== "undefined") {
  // Perubahan dari tab lain (mis. tab admin) langsung terlihat.
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    memory = null;
    notifyLocal();
  });
}

// ---------------------------------------------------------------- store
function createStore<T>(start: (set: (next: Loadable<T>) => void) => () => void) {
  let snapshot: Loadable<T> = LOADING;
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const set = (next: Loadable<T>) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (!stop) stop = start(set);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          stop?.();
          stop = null;
        }
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: (): Loadable<T> => LOADING,
  };
}

function collectionStore<K extends Name>(name: K) {
  const parse = PARSE[name];
  const finish = (items: Collections[K][]) => items.sort(SORT[name]);

  return createStore<Collections[K][]>((set) => {
    if (isLocal) {
      const emit = () =>
        set({
          data: finish(Object.entries(readLocal()[name] ?? {}).map(([id, d]) => parse(id, d))),
          loading: false,
          error: null,
        });
      localListeners.add(emit);
      emit();
      return () => {
        localListeners.delete(emit);
      };
    }
    const ref = collection(getDb(), name);
    return onSnapshot(
      name === "alerts" ? query(ref, orderBy("createdAt", "desc"), limit(200)) : ref,
      (snap) => set({ data: finish(snap.docs.map((d) => parse(d.id, d.data()))), loading: false, error: null }),
      () => set({ data: null, loading: false, error: ERROR_MESSAGE }),
    );
  });
}

const stores = {
  sites: collectionStore("sites"),
  alerts: collectionStore("alerts"),
  news: collectionStore("news"),
  education: collectionStore("education"),
  settings: collectionStore("settings"),
};

export function useCollection<K extends Name>(name: K): Loadable<Collections[K][]> {
  const store = stores[name] as unknown as ReturnType<typeof createStore<Collections[K][]>>;
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

export const useSites = () => useCollection("sites");
export const useAlerts = () => useCollection("alerts");

/** data === null dengan loading === false dan error === null berarti tidak ditemukan. */
export function useAlert(id: string): Loadable<Alert> {
  const { data, loading, error } = useAlerts();
  const found = useMemo(() => data?.find((alert) => alert.id === id) ?? null, [data, id]);
  return { data: found, loading, error };
}

/** Peringatan kuning/merah yang belum selesai, paling gawat di atas. */
export function useOpenAlerts(): Alert[] {
  const { data } = useAlerts();
  return useMemo(() => {
    const rank = { green: 0, yellow: 1, red: 2 };
    return (data ?? [])
      .filter((a) => a.resolvedAt === null && a.level !== "green")
      .sort((a, b) => rank[b.level] - rank[a.level] || (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }, [data]);
}

// ---------------------------------------------------------------- tulis
export async function saveDoc(name: Name, id: string | null, data: object): Promise<string> {
  const key = id || crypto.randomUUID().slice(0, 12);
  const rest = Object.fromEntries(Object.entries(data).filter(([k, v]) => k !== "id" && v !== undefined));
  if (isLocal) {
    const all = readLocal();
    writeLocal({ ...all, [name]: { ...all[name], [key]: { ...all[name]?.[key], ...rest } } });
    notifyLocal();
    return key;
  }
  const out = Object.fromEntries(
    Object.entries(rest).map(([k, v]) => [
      k,
      TIME_KEYS.includes(k) && typeof v === "number" ? Timestamp.fromMillis(v) : v,
    ]),
  );
  await setDoc(doc(getDb(), name, key), out, { merge: true });
  return key;
}

export async function removeDoc(name: Name, id: string) {
  if (isLocal) {
    const all = readLocal();
    const next = { ...all[name] };
    delete next[id];
    writeLocal({ ...all, [name]: next });
    notifyLocal();
    return;
  }
  await deleteDoc(doc(getDb(), name, id));
}

// ---------------------------------------------------------------- admin
const SESSION = "floodprint-admin";
const authListeners = new Set<() => void>();

const authStore = createStore<{ email: string }>((set) => {
  if (isLocal) {
    const emit = () => {
      const email = sessionStorage.getItem(SESSION);
      set({ data: email ? { email } : null, loading: false, error: null });
    };
    authListeners.add(emit);
    emit();
    return () => {
      authListeners.delete(emit);
    };
  }
  return onAuthStateChanged(getFirebaseAuth(), (user) =>
    set({ data: user ? { email: user.email ?? "admin" } : null, loading: false, error: null }),
  );
});

export const useAdmin = () =>
  useSyncExternalStore(authStore.subscribe, authStore.getSnapshot, authStore.getServerSnapshot);

export async function login(email: string, password: string) {
  if (isLocal) {
    sessionStorage.setItem(SESSION, email);
    authListeners.forEach((listener) => listener());
    return;
  }
  await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function logout() {
  if (isLocal) {
    sessionStorage.removeItem(SESSION);
    authListeners.forEach((listener) => listener());
    return;
  }
  await signOut(getFirebaseAuth());
}

/** Status titik = level tertinggi dari peringatan yang belum selesai di titik itu. */
export function useSyncSite() {
  const { data: alerts } = useAlerts();
  const { data: sites } = useSites();
  return useCallback(
    async (siteId: string, changed: Alert | null, oldId: string | null) => {
      if (!sites?.some((site) => site.id === siteId)) return;
      const open = (alerts ?? []).filter((a) => a.id !== oldId);
      if (changed) open.push(changed);
      const levels = open.filter((a) => a.siteId === siteId && a.resolvedAt === null).map((a) => a.level);
      const status: Level = levels.includes("red") ? "red" : levels.includes("yellow") ? "yellow" : "green";
      await saveDoc("sites", siteId, { status, updatedAt: Date.now() });
    },
    [alerts, sites],
  );
}
