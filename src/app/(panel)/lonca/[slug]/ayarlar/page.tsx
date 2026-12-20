import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Card, Skeleton } from "@/components/ui/card";
import { updateGuildAction } from "@/features/guilds/actions";
import { getGuildContext } from "@/features/guilds/access";
import { GuildSettingsForm } from "@/features/guilds/components/guild-settings-form";
import { can } from "@/features/guilds/permissions";
import { COMMON_TIMEZONES } from "@/lib/datetime";

export const metadata: Metadata = { title: "Ayarlar" };

export default function SettingsPage({ params }: PageProps<"/lonca/[slug]/ayarlar">) {
  return (
    <div className="mx-auto max-w-xl">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Settings params={params} />
      </Suspense>
    </div>
  );
}

async function Settings({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGuildContext(slug);
  if (!can(ctx.membership.role, "guild.update")) notFound();
  return (
    <Card className="p-5">
      <h2 className="mb-1 text-lg font-bold">Lonca ayarları</h2>
      <p className="mb-4 text-sm text-muted">Oyun: {ctx.template.name} (lonca kurulduktan sonra değiştirilemez)</p>
      <GuildSettingsForm
        action={updateGuildAction.bind(null, slug)}
        defaults={{
          name: ctx.guild.name,
          serverName: ctx.guild.serverName,
          description: ctx.guild.description,
          timezone: ctx.guild.timezone,
        }}
        timezones={COMMON_TIMEZONES}
      />
    </Card>
  );
}
