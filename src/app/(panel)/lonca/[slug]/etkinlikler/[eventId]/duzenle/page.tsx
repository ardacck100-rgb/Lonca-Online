import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui/card";
import { updateEventAction } from "@/features/events/actions";
import { EventForm } from "@/features/events/components/event-form";
import { getEvent } from "@/features/events/queries";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { utcToZonedInput } from "@/lib/datetime";
import { isUuid } from "@/lib/ids";

export const metadata: Metadata = { title: "Etkinliği düzenle" };

export default function EditEventPage({ params }: PageProps<"/lonca/[slug]/etkinlikler/[eventId]/duzenle">) {
  return (
    <div className="mx-auto max-w-xl">
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <EditEvent params={params} />
      </Suspense>
    </div>
  );
}

async function EditEvent({ params }: { params: Promise<{ slug: string; eventId: string }> }) {
  const { slug, eventId } = await params;
  if (!isUuid(eventId)) notFound();
  const ctx = await getGuildContext(slug);
  if (!can(ctx.membership.role, "event.manage")) notFound();
  const found = await getEvent(ctx.guild.id, eventId);
  if (!found) notFound();
  const { event } = found;
  const tz = ctx.guild.timezone;

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/lonca/${slug}/etkinlikler/${eventId}`} className="text-sm text-muted hover:text-fg">
        ← Etkinlik
      </Link>
      <Card className="p-5">
        <h2 className="mb-4 text-lg font-bold">Etkinliği düzenle</h2>
        <EventForm
          action={updateEventAction.bind(null, slug, eventId)}
          defaults={{
            presetKey: event.presetKey,
            title: event.title,
            type: event.type,
            startsAt: utcToZonedInput(event.startsAt, tz),
            durationMinutes: event.endsAt
              ? String(Math.round((event.endsAt.getTime() - event.startsAt.getTime()) / 60_000))
              : "",
            location: event.location,
            description: event.description,
            minLevel: event.minLevel,
            capacity: event.capacity,
          }}
          timeZone={tz}
          maxLevel={ctx.template.maxLevel}
          submitLabel="Kaydet"
          presets={ctx.template.eventPresets}
        />
      </Card>
    </div>
  );
}
