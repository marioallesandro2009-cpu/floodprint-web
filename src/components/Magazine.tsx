import Link from "next/link";
import { formatTime } from "@/lib/levels";
import Tile, { type Story } from "./Tile";

function Row({ story, shifted }: { story: Story; shifted: boolean }) {
  const body = (
    <>
      <span className={`block shrink-0 overflow-hidden rounded-xl bg-tint ${shifted ? "h-20 w-24" : "h-24 w-32"}`}>
        {story.image && /^https?:\/\//.test(story.image) && (
          // eslint-disable-next-line @next/next/no-img-element -- thumbnail dari banyak host eksternal
          <img src={story.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
        )}
      </span>
      <span className="min-w-0">
        <span className="line-clamp-3 font-bold leading-snug group-hover:text-primary">{story.title}</span>
        <span className="mt-1 block text-sm text-muted">
          {story.source} · {formatTime(story.time)}
        </span>
      </span>
    </>
  );
  const className = `group flex gap-4 border-b border-line py-4 ${shifted ? "sm:ml-10 flex-row-reverse justify-between text-right" : ""}`;
  return story.href.startsWith("http") ? (
    <a href={story.href} target="_blank" rel="noopener noreferrer" className={className}>
      {body}
    </a>
  ) : (
    <Link href={story.href} className={className}>
      {body}
    </Link>
  );
}

/** Satu berita besar, sisanya baris dengan foto kecil yang selang-seling. */
export default function Magazine({ stories }: { stories: Story[] }) {
  const [first, ...rest] = stories;
  if (!first) return null;
  return (
    <div className="grid gap-x-10 gap-y-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="[&_.line-clamp-3]:text-2xl [&_.line-clamp-3]:sm:text-3xl">
        <Tile story={first} />
      </div>
      <ul className="lg:mt-10">
        {rest.map((story, i) => (
          <li key={story.key}>
            <Row story={story} shifted={i % 2 === 1} />
          </li>
        ))}
      </ul>
    </div>
  );
}
