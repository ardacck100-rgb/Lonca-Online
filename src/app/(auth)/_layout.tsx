import { Stack } from "expo-router";
import { screenOptions } from "@/lib/navigation";

export default function AuthLayout() {
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="giris" options={{ headerShown: false }} />
      <Stack.Screen name="kayit" options={{ title: "Kayıt ol" }} />
      <Stack.Screen name="sifremi-unuttum" options={{ title: "Şifremi unuttum" }} />
    </Stack>
  );
}
