import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatTime } from "@/lib/datetime";
import { ATTENDANCE_LABELS, EVENT_TYPE_LABELS, EVENT_TYPE_TONES } from "../labels";
import type { EventListItem } from "../queries";

export function EventCard({ slug, event, timeZone }: { slug: string; event: EventListItem; timeZone: string }) {
  const cancelled = event.status === "cancelled";
  return (
    <Link href={`/lonca/${slug}/etkinlikler/${event.id}`} className="block">
      <Card className="flex items-center gap-4 p-4 transition hover:border-accent/60">
        <div className="w-14 shrink-0 text-center">
          <p className="text-lg font-bold tabular-nums">{formatTime(event.startsAt, timeZone)}</p>
          {event.endsAt ? <p className="text-xs text-muted tabular-nums">{formatTime(event.endsAt, timeZone)}</p> : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-semibold ${cancelled ? "text-muted line-through" : ""}`}>{event.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <Badge tone={EVENT_TYPE_TONES[event.type]}>{EVENT_TYPE_LABELS[event.type]}</Badge>
            {cancelled ? <Badge tone="red">İptal</Badge> : null}
            {event.location ? <span className="truncate">{event.location}</span> : null}
          </div>
        </div>
        <div className="shrink-0 text-right text-xs">
          <p className="font-semibold text-success">
            {event.going}
            {event.capacity ? `/${event.capacity}` : ""} geliyor
          </p>
          {event.maybe ? <p className="text-warning">{event.maybe} belki</p> : null}
          {event.myStatus ? <p className="mt-1 text-muted">Sen: {ATTENDANCE_LABELS[event.myStatus]}</p> : <p className="mt-1 text-accent">Yanıt bekliyor</p>}
        </div>
      </Card>
    </Link>
  );
}
