import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card, ListSkeleton } from "@/components/ui/card";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { ArchetypeSummary } from "@/features/members/components/archetype-summary";
import { MemberList } from "@/features/members/components/member-list";
import { listMembers } from "@/features/members/queries";

export const metadata: Metadata = { title: "Üyeler" };

export default function MembersPage({ params, searchParams }: PageProps<"/lonca/[slug]/uyeler">) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <Members params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Members({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const { hosgeldin } = await searchParams;
  const ctx = await getGuildContext(slug);
  const members = await listMembers(ctx.guild.id);
  const me = members.find((m) => m.memberId === ctx.membership.id);

  return (
    <div className="flex flex-col gap-4">
      {me && !me.characterId ? (
        <Card className="flex flex-col gap-3 border-accent/40 bg-accent/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">{hosgeldin ? "Loncan hazır! 🎉" : "Karakterini ekle"}</p>
            <p className="text-sm text-muted">Oyun içi ismini, sınıfını ve levelini gir ki lonca seni tanısın.</p>
          </div>
          <ButtonLink href={`/lonca/${slug}/uyeler/${ctx.membership.id}`}>Karakterimi ekle</ButtonLink>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Üyeler <span className="text-muted">({members.length})</span>
        </h2>
        <div className="flex gap-2">
          <ButtonLink href={`/lonca/${slug}/uyeler/${ctx.membership.id}`} variant="secondary" size="sm">
            Karakterim
          </ButtonLink>
          {can(ctx.membership.role, "invite.manage") ? (
            <ButtonLink href={`/lonca/${slug}/uyeler/davet`} size="sm">
              Davet et
            </ButtonLink>
          ) : null}
        </div>
      </div>

      <ArchetypeSummary items={members} />

      <MemberList
        slug={slug}
        classes={ctx.classes.map((c) => ({ id: c.id, name: c.name }))}
        members={members.map((m) => ({
          memberId: m.memberId,
          role: m.role,
          userName: m.userName,
          characterName: m.characterName,
          level: m.level,
          classId: m.classId,
          className: m.className,
          classColor: m.classColor,
          characterCount: m.characterCount,
          isMe: m.memberId === ctx.membership.id,
        }))}
      />
    </div>
  );
}
