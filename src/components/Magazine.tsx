import Link from "next/link";
import { formatTime } from "@/lib/levels";
import Tile, { type Story } from "./Tile";

function Row({ story }: { story: Story }) {
  const body = (
    <>
      <span className="block h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-tint sm:h-24 sm:w-32">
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
  const className = "group flex gap-4 border-b border-line py-4";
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

/** Satu berita besar, sisanya baris dengan foto kecil. */
export default function Magazine({ stories }: { stories: Story[] }) {
  const [first, ...rest] = stories;
  if (!first) return null;
  return (
    <div className="grid gap-x-10 gap-y-2 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="[&_.line-clamp-3]:text-2xl [&_.line-clamp-3]:sm:text-3xl">
        <Tile story={first} />
      </div>
      <ul>
        {rest.map((story) => (
          <li key={story.key}>
            <Row story={story} />
          </li>
        ))}
      </ul>
    </div>
  );
}
