import { useState } from "react";
import { View } from "react-native";
import { Badge, Banner, Button, Card, ErrorState, Loading, Row, Screen, SectionTitle, SelectField, Text } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { invitableRoles, ROLE_LABELS, type GuildRole } from "@/features/guilds/permissions";
import { inviteMessage, listActiveInvites } from "@/features/invites/queries";
import { rpc } from "@/lib/api";
import { formatDateTime } from "@/lib/datetime";
import { shareText } from "@/lib/dialogs";
import { colors, space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

const USES = [
  { value: "", label: "Sınırsız" },
  { value: "1", label: "1 kişi" },
  { value: "5", label: "5 kişi" },
  { value: "10", label: "10 kişi" },
  { value: "25", label: "25 kişi" },
];
const EXPIRY = [
  { value: "24", label: "1 gün" },
  { value: "168", label: "7 gün" },
  { value: "720", label: "30 gün" },
  { value: "2160", label: "90 gün" },
];

export default function InvitesScreen() {
  const { guild, me } = useGuild();
  const q = useQuery(() => listActiveInvites(guild.id), [guild.id]);
  const roles = invitableRoles(me.role);
  const [role, setRole] = useState<GuildRole>("member");
  const [maxUses, setMaxUses] = useState("");
  const [expiry, setExpiry] = useState("168");
  const [notice, setNotice] = useState<string | null>(null);
  const form = useSubmit(["role", "maxUses", "expiresInHours"]);
  const revoke = useSubmit();

  async function share(code: string) {
    const how = await shareText(inviteMessage(guild.name, code));
    setNotice(how === "copied" ? "Davet metni panoya kopyalandı." : null);
  }

  async function create() {
    setNotice(null);
    const code = await form.submit(() =>
      rpc("create_invite", {
        p_guild_id: guild.id,
        p_role: role,
        p_max_uses: maxUses ? Number(maxUses) : undefined,
        p_expires_in_hours: Number(expiry),
      }),
    );
    if (!code) return;
    q.reload();
    await share(code);
  }

  async function onRevoke(id: string) {
    const res = await revoke.submit(() => rpc("revoke_invite", { p_invite_id: id }));
    if (res !== undefined) q.reload();
  }

  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
      <Card style={{ gap: space.lg }}>
        <Text variant="heading">Yeni davet</Text>
        <Text variant="small">
          Kodu Discord&apos;a ya da WhatsApp&apos;a gönder. Arkadaşın uygulamada &quot;Davet koduyla katıl&quot;a dokunup kodu girer.
        </Text>
        <Banner message={form.formError} />
        {roles.length > 1 ? (
          <SelectField label="Rol" value={role} onChange={setRole} error={form.fieldError("role")} options={roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))} />
        ) : null}
        <SelectField label="Kullanım sınırı" value={maxUses} onChange={setMaxUses} error={form.fieldError("maxUses")} options={USES} />
        <SelectField label="Geçerlilik" value={expiry} onChange={setExpiry} error={form.fieldError("expiresInHours")} options={EXPIRY} />
        <Button title="Davet oluştur ve paylaş" onPress={create} loading={form.pending} />
      </Card>
      <Banner message={notice} tone="success" />
      <Banner message={revoke.formError} />

      <SectionTitle>Aktif davetler</SectionTitle>
      {q.loading ? (
        <Loading />
      ) : !q.data ? (
        <ErrorState message={q.error ?? ""} onRetry={q.reload} />
      ) : q.data.length ? (
        q.data.map((i) => (
          <Card key={i.id}>
            <Row style={{ justifyContent: "space-between" }}>
              <Text selectable style={{ fontSize: 20, fontWeight: "800", letterSpacing: 2, fontVariant: ["tabular-nums"] }}>
                {i.code.toUpperCase()}
              </Text>
              <Badge label={i.member_id ? "Kişiye özel" : ROLE_LABELS[i.role]} color={i.role === "officer" ? colors.accent : colors.muted} />
            </Row>
            <Text variant="small">
              {i.use_count} kullanım{i.max_uses ? ` / ${i.max_uses}` : ""}
              {i.expires_at ? ` · ${formatDateTime(new Date(i.expires_at), guild.timezone)} tarihine kadar` : ""}
            </Text>
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <Button title="Paylaş" variant="secondary" size="sm" onPress={() => share(i.code)} />
              <Button title="İptal et" variant="ghost" size="sm" onPress={() => onRevoke(i.id)} />
            </View>
          </Card>
        ))
      ) : (
        <Card>
          <Text variant="muted">Aktif davet yok.</Text>
        </Card>
      )}
    </Screen>
  );
}
