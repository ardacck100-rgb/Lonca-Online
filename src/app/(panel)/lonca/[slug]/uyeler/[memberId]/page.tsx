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
  deleteCharacterAction,
  removeMemberAction,
  saveCharacterAction,
  setMainCharacterAction,
  transferLeadershipAction,
} from "@/features/members/actions";
import { CharacterForm } from "@/features/members/components/character-form";
import { MAX_CHARACTERS_PER_MEMBER } from "@/features/members/schemas";
import { getMember, listCharacters, type CharacterRow } from "@/features/members/queries";
import type { GuildContext } from "@/features/guilds/access";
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
  const characters = await listCharacters(ctx.guild.id, member.memberId);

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

        <CharacterSection
          slug={slug}
          memberId={member.memberId}
          editable={editable}
          characters={characters}
          ctx={ctx}
        />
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

function CharacterSection({
  slug,
  memberId,
  editable,
  characters,
  ctx,
}: {
  slug: string;
  memberId: string;
  editable: boolean;
  characters: CharacterRow[];
  ctx: GuildContext;
}) {
  const formProps = {
    classes: ctx.classes.map((c) => ({ id: c.id, name: c.name })),
    minLevel: ctx.template.minLevel,
    maxLevel: ctx.template.maxLevel,
    memberFields: ctx.template.memberFields,
  };

  if (characters.length === 0) {
    return editable ? (
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Karakter ekle</h3>
        <CharacterForm action={saveCharacterAction.bind(null, slug, memberId, null)} submitLabel="Karakteri ekle" {...formProps} />
      </div>
    ) : (
      <p className="text-sm text-muted">Bu üye henüz karakter girmedi.</p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-semibold">
        Karakterler <span className="text-muted">({characters.length})</span>
      </h3>
      <ul className="flex flex-col gap-2">
        {characters.map((c) => (
          <li key={c.id} className="rounded-lg border border-border bg-bg">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="truncate">{c.name}</span>
                    {c.isMain ? <Badge tone="accent">Ana</Badge> : <Badge>Alt</Badge>}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge tone={c.classColor}>{c.className}</Badge>
                    Lv {c.level}
                    {ctx.template.memberFields.map((f) => {
                      const v = formatAttribute(f, c.attributes?.[f.key]);
                      return v ? <span key={f.key}>· {f.label}: {v}</span> : null;
                    })}
                  </span>
                </span>
                {editable ? <span className="text-xs text-accent group-open:hidden">Düzenle</span> : null}
              </summary>
              {editable ? (
                <div className="flex flex-col gap-3 border-t border-border p-3">
                  <CharacterForm
                    action={saveCharacterAction.bind(null, slug, memberId, c.id)}
                    defaults={{ name: c.name, classId: c.classId, level: c.level, attributes: c.attributes }}
                    {...formProps}
                  />
                  <div className="flex gap-2">
                    {!c.isMain ? (
                      <form action={setMainCharacterAction.bind(null, slug, memberId, c.id)} className="flex-1">
                        <Button type="submit" variant="secondary" size="sm" className="w-full">
                          Ana karakter yap
                        </Button>
                      </form>
                    ) : null}
                    <form action={deleteCharacterAction.bind(null, slug, memberId, c.id)} className="flex-1">
                      <ConfirmButton variant="danger" size="sm" className="w-full" confirm={`${c.name} silinsin mi?`}>
                        Karakteri sil
                      </ConfirmButton>
                    </form>
                  </div>
                </div>
              ) : null}
            </details>
          </li>
        ))}
      </ul>
      {editable && characters.length < MAX_CHARACTERS_PER_MEMBER ? (
        <details className="rounded-lg border border-dashed border-border">
          <summary className="cursor-pointer list-none p-3 text-sm font-medium text-accent [&::-webkit-details-marker]:hidden">
            + Alt karakter ekle
          </summary>
          <div className="border-t border-border p-3">
            <CharacterForm action={saveCharacterAction.bind(null, slug, memberId, null)} submitLabel="Karakteri ekle" {...formProps} />
          </div>
        </details>
      ) : null}
    </div>
  );
}
