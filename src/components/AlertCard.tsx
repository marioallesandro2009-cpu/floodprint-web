import Link from "next/link";
import { CAUSES, LEVELS, formatTime } from "@/lib/levels";
import type { Alert } from "@/lib/types";
import LevelBadge from "./LevelBadge";

export default function AlertCard({ alert }: { alert: Alert }) {
  return (
    <Link href={`/alert/${alert.id}`} className={`card block border-l-8 ${LEVELS[alert.level].border} hover:shadow-md`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LevelBadge level={alert.level} />
        <span className="text-sm text-ink/80">{formatTime(alert.createdAt)}</span>
      </div>
      <h3 className="mt-2 font-bold text-ink">{alert.siteName}</h3>
      <p className="mt-1 text-sm">
        Penyebab: <strong>{CAUSES[alert.cause]}</strong>
        {alert.minutesToOverflow !== null && (
          <>
            {" "}
            · Perkiraan meluap: <strong>{alert.minutesToOverflow} menit</strong>
          </>
        )}
      </p>
      {alert.resolvedAt !== null && <p className="mt-1 text-sm text-ink/80">Sudah selesai</p>}
    </Link>
  );
}
