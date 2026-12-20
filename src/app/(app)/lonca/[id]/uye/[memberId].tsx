import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, SectionTitle, SelectField, Text } from "@/components/ui";
import { formatAttribute } from "@/features/games/member-fields";
import { useGuild } from "@/features/guilds/guild-context";
import { canChangeRole, canEditCharacter, canRemoveMember, canTransferLeadership, ROLE_LABELS, type GuildRole } from "@/features/guilds/permissions";
import { ClassBadge, RoleBadge } from "@/features/members/components";
import { getMember, listCharacters, type Character } from "@/features/members/queries";
import { rpc } from "@/lib/api";
import { confirm, shareText } from "@/lib/dialogs";
import { colors, space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

export default function MemberScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const ctx = useGuild();
  const q = useQuery(() => Promise.all([getMember(memberId), listCharacters(memberId)]), [memberId]);
  const action = useSubmit();
  const [notice, setNotice] = useState<string | null>(null);

  if (q.loading) return <Loading />;
  if (!q.data) return <ErrorState message={q.error ?? ""} onRetry={q.reload} />;
  const [member, characters] = q.data;
  if (!member) return <EmptyState title="Üye bulunamadı" />;

  const isSelf = member.id === ctx.me.memberId;
  const role = member.role as GuildRole;
  const canEdit = canEditCharacter(ctx.me.role, role, isSelf);
  const params = { id: ctx.guild.id, memberId: member.id! };

  async function run(fn: Parameters<typeof action.submit>[0], after?: () => void) {
    setNotice(null);
    const res = await action.submit(fn);
    if (res !== undefined) {
      after?.();
      q.reload();
      ctx.reload();
    }
  }

  async function deleteCharacter(c: Character) {
    if (!(await confirm("Karakteri sil", `${c.name} silinsin mi?`, "Sil"))) return;
    await run(() => rpc("delete_character", { p_character_id: c.id }));
  }

  async function changeRole(next: GuildRole) {
    await run(() => rpc("change_member_role", { p_member_id: member!.id!, p_role: next }));
  }

  async function transfer() {
    if (!(await confirm("Liderliği devret", `${member!.name} lider olacak, sen yardımcı olacaksın. Emin misin?`, "Devret"))) return;
    await run(() => rpc("transfer_leadership", { p_member_id: member!.id! }));
  }

  async function remove() {
    if (!(await confirm("Üyeyi çıkar", `${member!.name} loncadan çıkarılsın mı? Karakterleri de silinir.`, "Çıkar"))) return;
    const res = await action.submit(() => rpc("remove_member", { p_member_id: member!.id! }));
    if (res !== undefined) router.back();
  }

  async function claimInvite() {
    const res = await action.submit(() => rpc("create_invite", { p_guild_id: ctx.guild.id, p_member_id: member!.id! }));
    if (!res) return;
    const how = await shareText(
      `${ctx.guild.name} loncasında senin için yer ayırdık (${member!.name}). Lonca Online uygulamasında "Davet koduyla katıl"a dokun ve bu kodu gir: ${res.toUpperCase()}\nlonca://davet/${res}`,
    );
    setNotice(how === "copied" ? `Davet metni kopyalandı. Kod: ${res.toUpperCase()}` : `Kod: ${res.toUpperCase()}`);
  }

  return (
    <>
      <Stack.Screen options={{ title: member.name ?? "Üye" }} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <Row style={{ flexWrap: "wrap" }}>
          <Text variant="title">{member.name}</Text>
          <RoleBadge role={member.role} />
          {member.is_placeholder ? <Badge label="Hesapsız" /> : null}
        </Row>
        <Banner message={action.formError} />
        <Banner message={notice} tone="success" />

        <SectionTitle>{`Karakterler (${characters.length})`}</SectionTitle>
        {characters.length ? (
          characters.map((c) => (
            <Card key={c.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <Row style={{ flex: 1 }}>
                  <Text variant="heading" numberOfLines={1}>
                    {c.name}
                  </Text>
                  {c.is_main ? <Badge label="Ana" color={colors.accent} /> : null}
                </Row>
                <Text style={{ fontWeight: "700" }}>Lv {c.level}</Text>
              </Row>
              <Row style={{ flexWrap: "wrap" }}>
                <ClassBadge classId={c.class_id} />
                {ctx.memberFields.map((f) => {
                  const v = formatAttribute(f, c.attributes[f.key]);
                  return v ? (
                    <Text key={f.key} variant="small">
                      {f.label}: {v}
                    </Text>
                  ) : null;
                })}
              </Row>
              {canEdit ? (
                <Row style={{ flexWrap: "wrap", marginTop: space.xs }}>
                  <Button
                    title="Düzenle"
                    variant="secondary"
                    size="sm"
                    onPress={() => router.push({ pathname: "/lonca/[id]/karakter", params: { ...params, characterId: c.id } })}
                  />
                  {!c.is_main ? (
                    <Button title="Ana yap" variant="secondary" size="sm" onPress={() => run(() => rpc("set_main_character", { p_character_id: c.id }))} />
                  ) : null}
                  <Button title="Sil" variant="ghost" size="sm" onPress={() => deleteCharacter(c)} />
                </Row>
              ) : null}
            </Card>
          ))
        ) : (
          <Card>
            <Text variant="muted">Henüz karakter eklenmemiş.</Text>
          </Card>
        )}
        {canEdit && characters.length < 10 ? (
          <Button
            title={characters.length ? "Alt karakter ekle" : "Karakter ekle"}
            variant={characters.length ? "secondary" : "primary"}
            onPress={() => router.push({ pathname: "/lonca/[id]/karakter", params })}
          />
        ) : null}

        {!isSelf && (ctx.me.role === "leader" || canRemoveMember(ctx.me.role, role, false) || member.is_placeholder) ? (
          <>
            <SectionTitle>Yönetim</SectionTitle>
            <Card style={{ gap: space.md }}>
              {!member.is_placeholder && canChangeRole(ctx.me.role, role, role === "officer" ? "member" : "officer", false) ? (
                <SelectField
                  label="Rol"
                  value={role}
                  onChange={changeRole}
                  options={(["officer", "member"] as const).map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                />
              ) : null}
              {member.is_placeholder && ctx.can("invite.manage") ? (
                <View style={{ gap: space.xs }}>
                  <Text variant="small">Bu oyuncunun hesabı yok. Kişiye özel davet gönderirsen kayıt olup bu kaydı sahiplenir.</Text>
                  <Button title="Kişiye özel davet gönder" variant="secondary" onPress={claimInvite} loading={action.pending} />
                </View>
              ) : null}
              {!member.is_placeholder && canTransferLeadership(ctx.me.role, false) ? (
                <Button title="Liderliği devret" variant="secondary" onPress={transfer} />
              ) : null}
              {canRemoveMember(ctx.me.role, role, false) ? <Button title="Loncadan çıkar" variant="danger" onPress={remove} /> : null}
            </Card>
          </>
        ) : null}
      </Screen>
    </>
  );
}
