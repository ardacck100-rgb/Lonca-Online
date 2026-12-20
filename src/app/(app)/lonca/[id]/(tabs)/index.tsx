import { router } from "expo-router";
import { View } from "react-native";
import { Button, Card, ErrorState, Loading, Row, Screen, SectionTitle, Text } from "@/components/ui";
import { EventCard } from "@/features/events/components";
import { listEvents } from "@/features/events/queries";
import { useGuild } from "@/features/guilds/guild-context";
import { ArchetypeSummary, ClassBadge } from "@/features/members/components";
import { listMembers } from "@/features/members/queries";
import { formatDayHeading } from "@/lib/datetime";
import { space } from "@/lib/theme";
import { useQuery } from "@/lib/use-query";

export default function GuildOverviewScreen() {
  const { guild, template, me, can } = useGuild();
  const q = useQuery(
    () => Promise.all([listMembers(guild.id), listEvents(guild.id, "upcoming", 3)]),
    [guild.id],
  );

  if (q.loading) return <Loading />;
  if (!q.data) return <ErrorState message={q.error ?? ""} onRetry={q.reload} />;
  const [members, events] = q.data;
  const mine = members.find((m) => m.id === me.memberId);
  const open = (path: "/lonca/[id]/karakter" | "/lonca/[id]/etkinlik/form", params: Record<string, string> = {}) =>
    router.push({ pathname: path, params: { id: guild.id, ...params } });

  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
      <Card>
        <Text variant="muted">
          {template.name}
          {guild.server_name ? ` · ${guild.server_name}` : ""} · {members.length} üye
        </Text>
        {guild.description ? <Text>{guild.description}</Text> : null}
      </Card>

      <SectionTitle>Karakterin</SectionTitle>
      {mine?.main_character_name ? (
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <Text variant="heading">{mine.main_character_name}</Text>
            <Text style={{ fontWeight: "700" }}>Lv {mine.main_character_level}</Text>
          </Row>
          <Row>
            <ClassBadge classId={mine.main_character_class_id} />
            {(mine.character_count ?? 0) > 1 ? <Text variant="small">+{(mine.character_count ?? 1) - 1} alt karakter</Text> : null}
          </Row>
          <Button
            title="Karakterlerim"
            variant="secondary"
            size="sm"
            onPress={() => router.push({ pathname: "/lonca/[id]/uye/[memberId]", params: { id: guild.id, memberId: me.memberId } })}
          />
        </Card>
      ) : (
        <Card>
          <Text>Lonca arkadaşların seni tanısın: oyun içi ismini, sınıfını ve levelini ekle.</Text>
          <Button title="Karakterini ekle" onPress={() => open("/lonca/[id]/karakter", { memberId: me.memberId })} />
        </Card>
      )}

      <SectionTitle
        right={
          <Text variant="small" onPress={() => router.push({ pathname: "/lonca/[id]/takvim", params: { id: guild.id } })}>
            Tümü ›
          </Text>
        }
      >
        Yaklaşan etkinlikler
      </SectionTitle>
      {events.length ? (
        events.map((e) => (
          <View key={e.id} style={{ gap: 4 }}>
            <Text variant="small">{formatDayHeading(new Date(e.starts_at!), guild.timezone)}</Text>
            <EventCard event={e} onPress={() => router.push({ pathname: "/lonca/[id]/etkinlik/[eventId]", params: { id: guild.id, eventId: e.id! } })} />
          </View>
        ))
      ) : (
        <Card>
          <Text variant="muted">Planlanmış etkinlik yok.</Text>
          {can("event.manage") ? <Button title="Etkinlik oluştur" size="sm" onPress={() => open("/lonca/[id]/etkinlik/form")} /> : null}
        </Card>
      )}

      <SectionTitle>Sınıf dağılımı</SectionTitle>
      <ArchetypeSummary members={members} />
      <Text variant="small" style={{ marginTop: space.xs }}>
        Ana karakterlere göre. Party önerisi bu dağılımı kullanacak.
      </Text>
    </Screen>
  );
}
