import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Banner, Card, Row, Screen, SectionTitle, Text } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { rpc } from "@/lib/api";
import { confirm } from "@/lib/dialogs";
import { colors, space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";

type IconName = keyof typeof Ionicons.glyphMap;

function Item({ icon, title, body, onPress, danger }: { icon: IconName; title: string; body?: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {({ pressed }) => (
        <Card style={[{ flexDirection: "row", alignItems: "center", gap: space.md }, pressed && { borderColor: colors.accent }]}>
          <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", color: danger ? colors.danger : colors.fg }}>{title}</Text>
            {body ? <Text variant="small">{body}</Text> : null}
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Card>
      )}
    </Pressable>
  );
}

export default function GuildMenuScreen() {
  const { guild, me, can } = useGuild();
  const leave = useSubmit();
  const params = { id: guild.id };

  async function onLeave() {
    if (!(await confirm("Loncadan ayrıl", `${guild.name} loncasından ayrılmak istiyor musun? Karakterlerin silinir.`, "Ayrıl"))) return;
    const res = await leave.submit(() => rpc("remove_member", { p_member_id: me.memberId }));
    if (res !== undefined) router.navigate("/");
  }

  return (
    <Screen>
      <Row>
        <Text variant="muted">Rolün:</Text>
        <Text style={{ fontWeight: "700" }}>{ROLE_LABELS[me.role]}</Text>
      </Row>
      <Banner message={leave.formError} />
      {can("invite.manage") ? (
        <Item icon="link-outline" title="Davetler" body="Davet kodu oluştur ve paylaş" onPress={() => router.push({ pathname: "/lonca/[id]/davetler", params })} />
      ) : null}
      {can("guild.update") ? (
        <Item icon="create-outline" title="Lonca ayarları" body="Ad, sunucu, saat dilimi" onPress={() => router.push({ pathname: "/lonca/[id]/ayarlar", params })} />
      ) : null}
      <Item
        icon="person-outline"
        title="Karakterlerim"
        onPress={() => router.push({ pathname: "/lonca/[id]/uye/[memberId]", params: { ...params, memberId: me.memberId } })}
      />
      <SectionTitle>Hesap</SectionTitle>
      <Item icon="person-circle-outline" title="Profil" onPress={() => router.push("/profil")} />
      <Item icon="swap-horizontal-outline" title="Loncalarım" onPress={() => router.navigate("/")} />
      {me.role !== "leader" ? <Item icon="exit-outline" title="Loncadan ayrıl" onPress={onLeave} danger /> : null}
      {me.role === "leader" ? (
        <Text variant="small">Lider loncadan ayrılmadan önce liderliği bir üyeye devretmeli (Üyeler → üye → Liderliği devret).</Text>
      ) : null}
    </Screen>
  );
}
