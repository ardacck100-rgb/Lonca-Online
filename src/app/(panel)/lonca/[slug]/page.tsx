import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, ListSkeleton } from "@/components/ui/card";
import { EventCard } from "@/features/events/components/event-card";
import { listEvents } from "@/features/events/queries";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { ArchetypeSummary } from "@/features/members/components/archetype-summary";
import { listMembers } from "@/features/members/queries";

export const metadata: Metadata = { title: "Özet" };

export default function GuildOverviewPage({ params }: PageProps<"/lonca/[slug]">) {
  return (
    <Suspense fallback={<ListSkeleton rows={4} />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGuildContext(slug);
  const [members, upcoming] = await Promise.all([
    listMembers(ctx.guild.id),
    listEvents(ctx.guild.id, ctx.membership.id, "upcoming", 3),
  ]);
  const me = members.find((m) => m.memberId === ctx.membership.id);
  const withCharacter = members.filter((m) => m.characterId);
  const avgLevel = withCharacter.length
    ? Math.round(withCharacter.reduce((s, m) => s + (m.level ?? 0), 0) / withCharacter.length)
    : null;

  return (
    <div className="flex flex-col gap-6">
      {ctx.guild.description ? <p className="text-sm text-fg/90">{ctx.guild.description}</p> : null}

      {me && !me.characterId ? (
        <Card className="flex flex-col gap-3 border-accent/40 bg-accent/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm">Henüz karakterini girmedin.</p>
          <ButtonLink href={`/lonca/${slug}/uyeler/${ctx.membership.id}`} size="sm">
            Karakterimi ekle
          </ButtonLink>
        </Card>
      ) : null}

      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Üye", members.length],
          ["Ort. level", avgLevel ?? "—"],
          ["Yaklaşan", upcoming.length === 3 ? "3+" : upcoming.length],
        ].map(([label, value]) => (
          <Card key={label} className="p-4 text-center">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="text-2xl font-bold">{value}</dd>
          </Card>
        ))}
      </dl>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Yaklaşan etkinlikler</h2>
          <Link href={`/lonca/${slug}/etkinlikler`} className="text-sm text-accent hover:underline">
            Takvim →
          </Link>
        </div>
        {upcoming.length ? (
          upcoming.map((e) => <EventCard key={e.id} slug={slug} event={e} timeZone={ctx.guild.timezone} />)
        ) : (
          <EmptyState title="Planlanmış etkinlik yok">
            {can(ctx.membership.role, "event.manage") ? (
              <ButtonLink href={`/lonca/${slug}/etkinlikler/yeni`} size="sm">
                Etkinlik oluştur
              </ButtonLink>
            ) : null}
          </EmptyState>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Sınıf dengesi</h2>
        <ArchetypeSummary items={members} />
        <p className="text-xs text-muted">
          {ctx.template.name} şablonu · {ctx.template.partySize} kişilik party · level {ctx.template.minLevel}–
          {ctx.template.maxLevel}
        </p>
      </section>
    </div>
  );
}
