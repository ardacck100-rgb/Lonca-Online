import { colors } from "./theme";

/** Tüm Stack'lerde ortak başlık görünümü. */
export const screenOptions = {
  headerStyle: { backgroundColor: colors.surface },
  headerTintColor: colors.fg,
  headerTitleStyle: { fontWeight: "700" as const },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: "minimal" as const,
  contentStyle: { backgroundColor: colors.bg },
};
