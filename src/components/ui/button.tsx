import { ActivityIndicator, Pressable, type PressableProps, StyleSheet, Text, View } from "react-native";
import { colors, radius } from "@/lib/theme";

type Variant = "primary" | "secondary" | "ghost" | "danger";

type Props = Omit<PressableProps, "children" | "style"> & {
  title: string;
  variant?: Variant;
  size?: "md" | "sm";
  loading?: boolean;
  /** Sol ikon vb. */
  left?: React.ReactNode;
  style?: PressableProps["style"];
};

export function Button({ title, variant = "primary", size = "md", loading, disabled, left, style, ...props }: Props) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      style={(state) => [
        styles.base,
        size === "sm" && styles.sm,
        styles[variant],
        state.pressed && styles.pressed,
        off && styles.disabled,
        typeof style === "function" ? style(state) : style,
      ]}
      {...props}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator size="small" color={textColor[variant]} /> : left}
        <Text style={[styles.text, size === "sm" && styles.textSm, { color: textColor[variant] }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const textColor: Record<Variant, string> = {
  primary: colors.accentFg,
  secondary: colors.fg,
  ghost: colors.fg,
  danger: colors.danger,
};

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  sm: { minHeight: 38, paddingHorizontal: 12, borderRadius: radius.sm },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  ghost: { backgroundColor: "transparent" },
  danger: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.danger },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.5 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { fontSize: 16, fontWeight: "700" },
  textSm: { fontSize: 14 },
});
