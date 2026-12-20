import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ListSkeleton } from "@/components/ui/card";
import { Agenda } from "@/features/events/components/agenda";
import { listEvents } from "@/features/events/queries";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Takvim" };

export default function EventsPage({ params, searchParams }: PageProps<"/lonca/[slug]/etkinlikler">) {
  return (
    <Suspense fallback={<ListSkeleton rows={4} />}>
      <Events params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Events({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const past = (await searchParams).gorunum === "gecmis";
  const ctx = await getGuildContext(slug);
  const events = await listEvents(ctx.guild.id, ctx.membership.id, past ? "past" : "upcoming");
  const base = `/lonca/${slug}/etkinlikler`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-border bg-surface p-1 text-sm">
          {[
            { href: base, label: "Yaklaşan", active: !past },
            { href: `${base}?gorunum=gecmis`, label: "Geçmiş", active: past },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              aria-current={t.active ? "page" : undefined}
              className={cn("rounded-md px-3 py-1.5", t.active ? "bg-surface-2 font-semibold" : "text-muted hover:text-fg")}
            >
              {t.label}
            </Link>
          ))}
        </div>
        {can(ctx.membership.role, "event.manage") ? (
          <ButtonLink href={`${base}/yeni`} size="sm">
            + Etkinlik
          </ButtonLink>
        ) : null}
      </div>
      <Agenda
        slug={slug}
        events={events}
        timeZone={ctx.guild.timezone}
        empty={past ? "Geçmiş etkinlik yok." : "Planlanmış etkinlik yok."}
      />
    </div>
  );
}
