import { LEVELS } from "@/lib/levels";
import type { Level } from "@/lib/types";

export default function LevelBadge({ level }: { level: Level }) {
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 text-sm font-bold ${LEVELS[level].bg} ${LEVELS[level].on}`}>
      {LEVELS[level].label}
    </span>
  );
}
