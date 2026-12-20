import { Text as RNText, type TextProps, StyleSheet } from "react-native";
import { colors } from "@/lib/theme";

type Variant = "title" | "heading" | "body" | "muted" | "small" | "label" | "error";

export function Text({ variant = "body", style, ...props }: TextProps & { variant?: Variant }) {
  return <RNText style={[styles.base, styles[variant], style]} {...props} />;
}

const styles = StyleSheet.create({
  base: { color: colors.fg, fontSize: 15, lineHeight: 21 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "800" },
  heading: { fontSize: 17, lineHeight: 23, fontWeight: "700" },
  body: {},
  muted: { color: colors.muted },
  small: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 0.5 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 18 },
});
