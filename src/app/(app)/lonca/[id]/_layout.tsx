import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Button, EmptyState, ErrorState, Loading, Screen } from "@/components/ui";
import { useUserId } from "@/features/auth/session";
import { GuildContext, loadGuildContext, makeGuildContext } from "@/features/guilds/guild-context";
import { screenOptions } from "@/lib/navigation";
import { useQuery } from "@/lib/use-query";

export default function GuildLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const q = useQuery(() => loadGuildContext(id, userId), [id, userId]);
  const reload = q.reload;
  const value = useMemo(() => (q.data ? makeGuildContext(q.data, reload) : null), [q.data, reload]);

  if (q.loading) return <Loading />;
  if (q.error && !q.data) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (!value) {
    return (
      <Screen safeTop>
        <EmptyState title="Lonca bulunamadı" body="Bu loncanın üyesi değilsin ya da lonca silinmiş.">
          <Button title="Loncalarıma dön" variant="secondary" onPress={() => router.replace("/")} />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <GuildContext.Provider value={value}>
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: value.guild.name }} />
        <Stack.Screen name="uye/[memberId]" options={{ title: "Üye" }} />
        <Stack.Screen name="uye/yeni" options={{ title: "Hesapsız üye ekle" }} />
        <Stack.Screen name="karakter" options={{ title: "Karakter", presentation: "modal" }} />
        <Stack.Screen name="etkinlik/[eventId]" options={{ title: "Etkinlik" }} />
        <Stack.Screen name="etkinlik/form" options={{ title: "Etkinlik", presentation: "modal" }} />
        <Stack.Screen name="davetler" options={{ title: "Davetler" }} />
        <Stack.Screen name="ayarlar" options={{ title: "Lonca ayarları" }} />
      </Stack>
    </GuildContext.Provider>
  );
}
