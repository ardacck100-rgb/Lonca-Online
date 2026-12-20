import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Tabs } from "expo-router/tabs";
import { Pressable } from "react-native";
import { useGuild } from "@/features/guilds/guild-context";
import { colors } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Ionicons name={name} color={color as string} size={size} />;
  };

export default function GuildTabs() {
  const { guild } = useGuild();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.fg,
        headerTitleStyle: { fontWeight: "700" },
        headerShadowVisible: false,
        headerTitle: guild.name,
        headerLeft: () => (
          <Pressable
            accessibilityLabel="Loncalarım"
            hitSlop={12}
            style={{ paddingHorizontal: 16 }}
            onPress={() => router.navigate("/")}
          >
            <Ionicons name="chevron-back" size={24} color={colors.fg} />
          </Pressable>
        ),
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Özet", tabBarIcon: icon("shield-outline") }} />
      <Tabs.Screen name="uyeler" options={{ title: "Üyeler", tabBarIcon: icon("people-outline") }} />
      <Tabs.Screen name="takvim" options={{ title: "Takvim", tabBarIcon: icon("calendar-outline") }} />
      <Tabs.Screen name="lonca" options={{ title: "Lonca", tabBarIcon: icon("settings-outline") }} />
    </Tabs>
  );
}
