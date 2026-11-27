import Link from "next/link";
import { formatTime } from "@/lib/levels";

export interface Story {
  key: string;
  title: string;
  href: string;
  time: number | string | null;
  image?: string;
  source: string;
}

export default function Tile({ story }: { story: Story }) {
  const body = (
    <>
      <span className="block aspect-video overflow-hidden rounded-2xl bg-tint">
        {story.image && /^https?:\/\//.test(story.image) && (
          // eslint-disable-next-line @next/next/no-img-element -- thumbnail dari banyak host eksternal
          <img src={story.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        )}
      </span>
      <span className="mt-2 line-clamp-3 block font-semibold leading-snug group-hover:text-primary">{story.title}</span>
      <span className="mt-1 block text-sm text-muted">
        {story.source} · {formatTime(story.time)}
      </span>
    </>
  );

  return story.href.startsWith("http") ? (
    <a href={story.href} target="_blank" rel="noopener noreferrer" className="group block">
      {body}
    </a>
  ) : (
    <Link href={story.href} className="group block">
      {body}
    </Link>
  );
}
