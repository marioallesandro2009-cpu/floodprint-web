// Bentuk data mengikuti ../../CONTRACT.md. Timestamp Firestore dikonversi ke milidetik.
export type Level = "green" | "yellow" | "red";
export type Cause = "normal" | "high_flow" | "blockage";

export interface Site {
  id: string;
  name: string;
  address: string;
  /** 0,0 berarti lokasi belum diatur. */
  lat: number;
  lng: number;
  status: Level;
  updatedAt: number | null;
  /** Pembacaan terakhir alat (cm). */
  reading: { h1: number; h2: number; limit: number; etaSeconds: number | null } | null;
  readingAt: number | null;
}

export interface Alert {
  id: string;
  siteId: string;
  siteName: string;
  level: Level;
  cause: Cause;
  waterLevelCm: number;
  limitCm: number;
  minutesToOverflow: number | null;
  message: string;
  createdAt: number | null;
  resolvedAt: number | null;
}

export interface NewsItem {
  title: string;
  source: string;
  url: string;
  publishedAt: string | null;
  imageUrl?: string;
}

export interface SourceLink {
  label: string;
  url: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface EducationItem {
  slug: string;
  title: string;
  summary: string;
  body: string;
  sources: SourceLink[];
  quiz?: QuizQuestion[];
}

export interface NewsSettings {
  id: string;
  keywords: string[];
  hiddenUrls: string[];
  hiddenSources: string[];
}

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  url: string;
  publishedAt: number | null;
}

export interface EducationDoc extends EducationItem {
  id: string;
  order: number;
}
