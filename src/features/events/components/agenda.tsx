import { EmptyState } from "@/components/ui/card";
import { addDays, dayKey, formatDayHeading } from "@/lib/datetime";
import type { EventListItem } from "../queries";
import { EventCard } from "./event-card";

/** Gün gün gruplanmış etkinlik listesi — mobilde takvim ızgarasından daha okunur. */
export function Agenda({ slug, events, timeZone, empty }: { slug: string; events: EventListItem[]; timeZone: string; empty: string }) {
  if (events.length === 0) return <EmptyState title={empty} />;

  const now = new Date();
  const today = dayKey(now, timeZone);
  const tomorrow = dayKey(addDays(now, 1), timeZone);
  const groups = new Map<string, EventListItem[]>();
  for (const e of events) {
    const key = dayKey(e.startsAt, timeZone);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <div className="flex flex-col gap-5">
      {[...groups.entries()].map(([key, items]) => (
        <section key={key} aria-label={formatDayHeading(items[0]!.startsAt, timeZone)}>
          <h3 className="mb-2 text-sm font-semibold capitalize text-muted">
            {key === today ? "Bugün · " : key === tomorrow ? "Yarın · " : ""}
            {formatDayHeading(items[0]!.startsAt, timeZone)}
          </h3>
          <div className="flex flex-col gap-2">
            {items.map((e) => (
              <EventCard key={e.id} slug={slug} event={e} timeZone={timeZone} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
