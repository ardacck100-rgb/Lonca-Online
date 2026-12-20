import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ErrorState } from "@/components/ui";
import { AuthProvider, useAuth } from "@/features/auth/session";
// Arka plan görevi modül yüklenirken tanımlanmalı (uygulama kapalıyken de bu dosya yüklenir).
import "@/features/notifications/background";
import { screenOptions } from "@/lib/navigation";
import { isConfigured } from "@/lib/supabase";
import { colors } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    border: colors.border,
    text: colors.fg,
    primary: colors.accent,
  },
};

function RootNavigator() {
  const { session, ready } = useAuth();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ ...screenOptions, headerShown: false }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      {/* Davet linki girişsiz de açılır; giriş yoksa önce giriş/kayıt ister. */}
      <Stack.Screen name="davet/[code]" options={{ headerShown: true, title: "Davet" }} />
      {/* E-posta ve OAuth dönüşleri: oturum bu ekranlarda değişir, korumalı gruplara bağlanmamalı. */}
      <Stack.Screen name="sifre-yenile" />
      <Stack.Screen name="auth-callback" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          {isConfigured ? (
            <AuthProvider>
              <RootNavigator />
            </AuthProvider>
          ) : (
            <ErrorState message="Uygulama yapılandırılmamış: EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_KEY derleme sırasında verilmeli." />
          )}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
