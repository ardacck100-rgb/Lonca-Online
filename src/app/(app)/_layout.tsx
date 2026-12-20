import { Stack } from "expo-router";
import { screenOptions } from "@/lib/navigation";

export default function AppLayout() {
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: "Loncalarım" }} />
      <Stack.Screen name="loncalar/yeni" options={{ title: "Lonca kur" }} />
      <Stack.Screen name="katil" options={{ title: "Davet koduyla katıl" }} />
      <Stack.Screen name="profil" options={{ title: "Profil" }} />
      <Stack.Screen name="lonca/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}
