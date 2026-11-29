import type { Metadata } from "next";
import { Instrument_Serif, Plus_Jakarta_Sans } from "next/font/google";
import AlarmCenter from "@/components/AlarmCenter";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "italic", variable: "--font-instrument" });

export const metadata: Metadata = {
  title: { default: "FloodPrint", template: "%s · FloodPrint" },
  description: "Pantauan saluran air, peringatan dini sumbatan, berita dan edukasi banjir dari tim Bulu Rebus.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${jakarta.variable} ${accent.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <Header />
        <AlarmCenter />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
