import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui/card";
import { createEventAction } from "@/features/events/actions";
import { EventForm } from "@/features/events/components/event-form";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { addDays, utcToZonedInput } from "@/lib/datetime";

export const metadata: Metadata = { title: "Yeni etkinlik" };

export default function NewEventPage({ params }: PageProps<"/lonca/[slug]/etkinlikler/yeni">) {
  return (
    <div className="mx-auto max-w-xl">
      <Suspense fallback={<Skeleton className="h-[32rem]" />}>
        <NewEvent params={params} />
      </Suspense>
    </div>
  );
}

async function NewEvent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGuildContext(slug);
  if (!can(ctx.membership.role, "event.manage")) notFound();

  // Varsayılan: yarın 21:00 (lonca saatiyle).
  const tomorrow = utcToZonedInput(addDays(new Date(), 1), ctx.guild.timezone).slice(0, 10);
  return (
    <div className="flex flex-col gap-4">
      <Link href={`/lonca/${slug}/etkinlikler`} className="text-sm text-muted hover:text-fg">
        ← Takvim
      </Link>
      <Card className="p-5">
        <h2 className="mb-4 text-lg font-bold">Yeni etkinlik</h2>
        <EventForm
          action={createEventAction.bind(null, slug)}
          defaults={{ startsAt: `${tomorrow}T21:00`, durationMinutes: "120" }}
          timeZone={ctx.guild.timezone}
          maxLevel={ctx.template.maxLevel}
          submitLabel="Etkinliği oluştur"
          presets={ctx.template.eventPresets}
        />
      </Card>
    </div>
  );
}
