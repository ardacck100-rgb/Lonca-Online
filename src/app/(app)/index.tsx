import { Ionicons } from "@expo/vector-icons";
import { Link, router, Stack } from "expo-router";
import { Pressable, View } from "react-native";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, Text } from "@/components/ui";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { listMyGuilds } from "@/features/guilds/queries";
import { UpdateBanner } from "@/features/updates/update-banner";
import { colors, space } from "@/lib/theme";
import { useQuery } from "@/lib/use-query";

export default function GuildListScreen() {
  const q = useQuery(listMyGuilds, []);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/profil" asChild>
              <Pressable accessibilityLabel="Profil" hitSlop={12}>
                <Ionicons name="person-circle-outline" size={28} color={colors.fg} />
              </Pressable>
            </Link>
          ),
        }}
      />
      {q.loading ? (
        <Loading />
      ) : q.error && !q.data ? (
        <ErrorState message={q.error} onRetry={q.reload} />
      ) : (
        <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
          <UpdateBanner />
          {q.data?.length ? (
            q.data.map((g) => (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/lonca/[id]", params: { id: g.id! } })}
              >
                {({ pressed }) => (
                  <Card style={pressed && { borderColor: colors.accent }}>
                    <Row style={{ justifyContent: "space-between" }}>
                      <Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>
                        {g.name}
                      </Text>
                      <Badge label={ROLE_LABELS[g.my_role!]} color={g.my_role === "leader" ? colors.accent : colors.muted} />
                    </Row>
                    <Text variant="muted">
                      {g.game_name}
                      {g.server_name ? ` · ${g.server_name}` : ""} · {g.member_count} üye
                    </Text>
                  </Card>
                )}
              </Pressable>
            ))
          ) : (
            <EmptyState title="Henüz bir loncan yok" body="Yeni bir lonca kur ya da lonca liderinden aldığın davet koduyla katıl." />
          )}
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            <Button title="Lonca kur" onPress={() => router.push("/loncalar/yeni")} />
            <Button title="Davet koduyla katıl" variant="secondary" onPress={() => router.push("/katil")} />
          </View>
        </Screen>
      )}
    </>
  );
}
