import { Stack } from "expo-router";
import { useNotifications } from "@/features/notifications/use-notifications";
import { screenOptions } from "@/lib/navigation";

export default function AppLayout() {
  useNotifications(true);
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: "Loncalarım" }} />
      <Stack.Screen name="loncalar/yeni" options={{ title: "Lonca kur" }} />
      <Stack.Screen name="katil" options={{ title: "Davet koduyla katıl" }} />
      <Stack.Screen name="profil" options={{ title: "Profil" }} />
      <Stack.Screen name="bildirimler" options={{ title: "Bildirimler" }} />
      <Stack.Screen name="lonca/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}
