"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LINKS } from "@/lib/nav";
import AlertBell from "./AlertBell";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/peringatan" && pathname.startsWith("/alert"));

  return (
    // z di atas lapisan peta Leaflet (maks. 1000).
    <header className="sticky top-0 z-[1100] border-b border-line bg-white/95">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 py-2">
        <Link href="/" className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-10 w-auto" />
          <span className="text-lg font-extrabold tracking-tight text-dark">
            Flood<span className="text-accent">Print</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-1 md:order-last md:ml-0">
          <AlertBell />
          <button type="button" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)} className="cursor-pointer rounded-full p-2 text-xl leading-none hover:bg-tint md:hidden">
            ☰
          </button>
        </div>
        <nav aria-label="Menu utama" className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 py-2 md:ml-auto md:flex md:w-auto md:flex-row md:py-0`}>
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={isActive(href) ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${isActive(href) ? "bg-tint text-primary" : "text-muted hover:text-primary"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
