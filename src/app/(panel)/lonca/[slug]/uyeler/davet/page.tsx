import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
import { getGuildContext } from "@/features/guilds/access";
import { can, invitableRoles, ROLE_LABELS } from "@/features/guilds/permissions";
import { createInviteAction, revokeInviteAction } from "@/features/invites/actions";
import { CopyInviteLink } from "@/features/invites/components/copy-link";
import { CreateInviteForm } from "@/features/invites/components/create-invite-form";
import { listInvites } from "@/features/invites/queries";
import { INVITE_PROBLEM_LABELS } from "@/features/invites/rules";
import { formatDateTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Davetler" };

export default function InvitesPage({ params }: PageProps<"/lonca/[slug]/uyeler/davet">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Invites params={params} />
      </Suspense>
    </div>
  );
}

async function Invites({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await getGuildContext(slug);
  if (!can(ctx.membership.role, "invite.manage")) notFound();
  const invites = await listInvites(ctx.guild.id);
  const tz = ctx.guild.timezone;

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/lonca/${slug}/uyeler`} className="text-sm text-muted hover:text-fg">
        ← Üyeler
      </Link>
      <Card className="p-5">
        <h2 className="mb-1 font-semibold">Yeni davet linki</h2>
        <p className="mb-4 text-sm text-muted">Linki Discord&apos;a veya oyun içi sohbete yapıştır; tıklayan kayıt olup loncaya katılır.</p>
        <CreateInviteForm action={createInviteAction.bind(null, slug)} roles={invitableRoles(ctx.membership.role)} />
      </Card>

      <Card>
        <h2 className="border-b border-border px-5 py-3 font-semibold">Davetler</h2>
        {invites.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">Henüz davet oluşturulmadı.</p>
        ) : (
          <ul className="divide-y divide-border">
            {invites.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-mono text-sm">
                    /davet/{inv.code} <Badge>{ROLE_LABELS[inv.role]}</Badge>
                  </p>
                  <p className="text-xs text-muted">
                    {inv.useCount}
                    {inv.maxUses ? `/${inv.maxUses}` : ""} kullanım ·{" "}
                    {inv.problem
                      ? INVITE_PROBLEM_LABELS[inv.problem]
                      : inv.expiresAt
                        ? `${formatDateTime(inv.expiresAt, tz)} tarihine kadar`
                        : "Süresiz"}
                  </p>
                </div>
                {inv.problem ? null : (
                  <div className="flex gap-2">
                    <CopyInviteLink path={`/davet/${inv.code}`} guildName={ctx.guild.name} />
                    <form action={revokeInviteAction.bind(null, slug, inv.id)}>
                      <Button type="submit" size="sm" variant="ghost">
                        İptal et
                      </Button>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
