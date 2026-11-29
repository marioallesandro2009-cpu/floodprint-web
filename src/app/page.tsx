import Link from "next/link";
import AlertList from "@/components/AlertList";
import HomeNews from "@/components/HomeNews";
import Maket from "@/components/maket/Maket";
import Monitor from "@/components/Monitor";

function Heading({ title, href, className = "" }: { title: string; href?: string; className?: string }) {
  return (
    <div className={`mb-5 flex items-end gap-5 ${className}`}>
      <h2 className="text-4xl font-extrabold leading-none tracking-tighter sm:text-5xl">{title}</h2>
      {href && (
        <Link href={href} className="pb-1 text-sm font-bold text-primary underline underline-offset-4">
          Lihat semua
        </Link>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <div className="-mt-6">
      <Monitor />
      <section className="mt-14">
        <Heading title="Berita banjir" href="/berita" />
        <HomeNews />
      </section>
      <section className="mt-24 lg:ml-[16%]">
        <Heading title="Peringatan" href="/peringatan" />
        <AlertList max={4} />
      </section>
      <section className="mt-16 lg:mr-[10%]">
        <Heading title="Maket Giliran Jemput" />
        <Maket />
      </section>
    </div>
  );
}
