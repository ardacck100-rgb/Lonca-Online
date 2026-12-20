import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, ListSkeleton, PageHeader } from "@/components/ui/card";
import { requireUser } from "@/features/auth/session";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { listMyGuilds } from "@/features/guilds/queries";

export const metadata: Metadata = { title: "Loncalarım" };

export default function GuildsPage() {
  return (
    <>
      <PageHeader
        title="Loncalarım"
        description="Üyesi olduğun loncalar. Davet linkiyle başka loncalara da katılabilirsin."
        actions={<ButtonLink href="/loncalar/yeni">+ Lonca kur</ButtonLink>}
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <GuildList />
      </Suspense>
    </>
  );
}

async function GuildList() {
  const user = await requireUser("/loncalar");
  const guilds = await listMyGuilds(user.id);
  if (guilds.length === 0) {
    return (
      <EmptyState title="Henüz bir loncan yok">
        <p className="max-w-sm text-sm text-muted">
          Kendi loncanı kur ya da lonca liderinden bir davet linki iste.
        </p>
        <ButtonLink href="/loncalar/yeni">Lonca kur</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {guilds.map((g) => (
        <li key={g.slug}>
          <Link href={`/lonca/${g.slug}`} className="block">
            <Card className="flex flex-col gap-2 p-4 transition hover:border-accent/60">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold">{g.name}</span>
                <Badge tone={g.role === "leader" ? "accent" : "slate"}>{ROLE_LABELS[g.role]}</Badge>
              </div>
              <p className="text-sm text-muted">
                {g.gameName}
                {g.serverName ? ` · ${g.serverName}` : ""} · {g.memberCount} üye
              </p>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
