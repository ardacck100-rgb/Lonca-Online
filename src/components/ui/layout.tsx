import { ActivityIndicator, RefreshControl, ScrollView, type ScrollViewProps, StyleSheet, View, type ViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, space } from "@/lib/theme";
import { Button } from "./button";
import { Text } from "./text";

/** Kaydırılabilir ekran gövdesi; aşağı çekince yenile (onRefresh verilirse). */
export function Screen({
  children,
  refreshing,
  onRefresh,
  contentContainerStyle,
  safeTop,
  ...props
}: ScrollViewProps & { refreshing?: boolean; onRefresh?: () => void; safeTop?: boolean }) {
  return (
    <SafeAreaView style={styles.safe} edges={safeTop ? ["top", "left", "right"] : ["left", "right"]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, contentContainerStyle]}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
          ) : undefined
        }
        {...props}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

export function Row({ style, ...props }: ViewProps) {
  return <View style={[styles.row, style]} {...props} />;
}

export function Badge({ label, color = colors.muted }: { label: string; color?: string }) {
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[styles.center, { gap: space.md }]}>
      <Text variant="muted" style={{ textAlign: "center" }}>
        {message}
      </Text>
      {onRetry ? <Button title="Tekrar dene" variant="secondary" size="sm" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <Card style={{ alignItems: "center", gap: space.sm, paddingVertical: space.xl }}>
      <Text variant="heading">{title}</Text>
      {body ? (
        <Text variant="muted" style={{ textAlign: "center" }}>
          {body}
        </Text>
      ) : null}
      {children}
    </Card>
  );
}

/** Formun üstündeki genel hata (alanla eşleşmeyenler). */
export function Banner({ message, tone = "danger" }: { message: string | null | undefined; tone?: "danger" | "success" }) {
  if (!message) return null;
  const color = tone === "danger" ? colors.danger : colors.success;
  return (
    <View style={[styles.banner, { borderColor: color }]} accessibilityRole="alert">
      <Text style={{ color }}>{message}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: "space-between", marginTop: space.sm }}>
      <Text variant="label">{children}</Text>
      {right}
    </Row>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, paddingBottom: 48 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.sm,
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  badge: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, backgroundColor: colors.bg },
  banner: { borderWidth: 1, borderRadius: radius.md, padding: space.md, backgroundColor: colors.surface },
});
