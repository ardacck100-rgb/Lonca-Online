import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/card";
import { getGuildContext } from "@/features/guilds/access";
import { GuildNav } from "@/features/guilds/components/guild-nav";
import { can, ROLE_LABELS } from "@/features/guilds/permissions";

export default function GuildLayout({ children, params }: LayoutProps<"/lonca/[slug]">) {
  return (
    <>
      <Suspense fallback={<GuildHeaderSkeleton />}>
        <GuildHeader params={params} />
      </Suspense>
      <div className="mt-5">{children}</div>
    </>
  );
}

async function GuildHeader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { guild, template, membership } = await getGuildContext(slug);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="truncate text-xl font-bold sm:text-2xl">{guild.name}</h1>
        <Badge tone="accent">{ROLE_LABELS[membership.role]}</Badge>
      </div>
      <p className="-mt-2 text-sm text-muted">
        {template.name}
        {guild.serverName ? ` · ${guild.serverName}` : ""}
      </p>
      <GuildNav slug={slug} showSettings={can(membership.role, "guild.update")} />
    </div>
  );
}

function GuildHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
