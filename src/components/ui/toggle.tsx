import { Pressable, Switch, View } from "react-native";
import { colors, space } from "@/lib/theme";
import { Text } from "./text";

/** Etiketli açma/kapama satırı. Satırın tamamı dokunulabilir. */
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ flexDirection: "row", alignItems: "center", gap: space.md, opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontWeight: "600" }}>{label}</Text>
        {hint ? <Text variant="small">{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.accent, false: colors.surface2 }}
        thumbColor={colors.fg}
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}
