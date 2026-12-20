import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Card, Skeleton } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { formatAttribute } from "@/features/games/member-fields";
import { getGuildContext } from "@/features/guilds/access";
import {
  canChangeRole,
  canEditCharacter,
  canRemoveMember,
  canTransferLeadership,
  ROLE_LABELS,
} from "@/features/guilds/permissions";
import {
  changeRoleAction,
  removeMemberAction,
  saveCharacterAction,
  transferLeadershipAction,
} from "@/features/members/actions";
import { CharacterForm } from "@/features/members/components/character-form";
import { getMember } from "@/features/members/queries";
import { isUuid } from "@/lib/ids";

export const metadata: Metadata = { title: "Üye" };

export default function MemberPage({ params }: PageProps<"/lonca/[slug]/uyeler/[memberId]">) {
  return (
    <div className="mx-auto max-w-xl">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MemberDetail params={params} />
      </Suspense>
    </div>
  );
}

async function MemberDetail({ params }: { params: Promise<{ slug: string; memberId: string }> }) {
  const { slug, memberId } = await params;
  if (!isUuid(memberId)) notFound();
  const ctx = await getGuildContext(slug);
  const member = await getMember(ctx.guild.id, memberId);
  if (!member) notFound();

  const actor = ctx.membership.role;
  const isSelf = member.memberId === ctx.membership.id;
  const editable = canEditCharacter(actor, member.role, isSelf);
  const roleOptions = (["officer", "member"] as const).filter((r) => canChangeRole(actor, member.role, r, isSelf));

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/lonca/${slug}/uyeler`} className="text-sm text-muted hover:text-fg">
        ← Üyeler
      </Link>

      <Card className="p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{member.characterName ?? member.userName}</h2>
            <p className="text-sm text-muted">
              {member.userName}
              {isSelf ? " (sen)" : ""}
            </p>
          </div>
          <Badge tone={member.role === "leader" ? "accent" : "slate"}>{ROLE_LABELS[member.role]}</Badge>
        </div>

        {editable ? (
          <CharacterForm
            action={saveCharacterAction.bind(null, slug, member.memberId)}
            classes={ctx.classes.map((c) => ({ id: c.id, name: c.name }))}
            minLevel={ctx.template.minLevel}
            maxLevel={ctx.template.maxLevel}
            memberFields={ctx.template.memberFields}
            defaults={{ name: member.characterName, classId: member.classId, level: member.level, attributes: member.attributes }}
          />
        ) : member.characterId ? (
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-muted">Sınıf</dt>
              <dd>
                <Badge tone={member.classColor ?? undefined}>{member.className}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted">Level</dt>
              <dd className="font-semibold">{member.level}</dd>
            </div>
            {ctx.template.memberFields.map((f) => (
              <div key={f.key}>
                <dt className="text-muted">{f.label}</dt>
                <dd>{formatAttribute(f, member.attributes?.[f.key]) ?? "—"}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted">Bu üye henüz karakterini girmedi.</p>
        )}
      </Card>

      {roleOptions.length > 0 || canTransferLeadership(actor, isSelf) || canRemoveMember(actor, member.role, isSelf) ? (
        <Card className="flex flex-col gap-4 p-5">
          <h3 className="font-semibold">Yönetim</h3>
          {roleOptions.length > 0 ? (
            <form action={changeRoleAction.bind(null, slug, member.memberId)} className="flex items-end gap-2">
              <label className="flex flex-1 flex-col gap-1.5 text-sm">
                Rol
                <Select name="role" defaultValue={member.role}>
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              </label>
              <Button type="submit" variant="secondary">
                Güncelle
              </Button>
            </form>
          ) : null}
          {canTransferLeadership(actor, isSelf) ? (
            <form action={transferLeadershipAction.bind(null, slug, member.memberId)}>
              <ConfirmButton variant="secondary" className="w-full" confirm="Liderliği bu üyeye devretmek istediğine emin misin?">
                Liderliği devret
              </ConfirmButton>
              <p className="mt-1 text-xs text-muted">Sen yardımcı olursun; bu işlemi yeni lider geri alabilir.</p>
            </form>
          ) : null}
          {canRemoveMember(actor, member.role, isSelf) ? (
            <form action={removeMemberAction.bind(null, slug, member.memberId)}>
              <ConfirmButton
                variant="danger"
                className="w-full"
                confirm={isSelf ? "Loncadan ayrılmak istediğine emin misin?" : "Bu üyeyi loncadan çıkarmak istediğine emin misin?"}
              >
                {isSelf ? "Loncadan ayrıl" : "Loncadan çıkar"}
              </ConfirmButton>
            </form>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
