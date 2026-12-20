import { useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, space } from "@/lib/theme";
import { Text } from "./text";

export function FieldShell({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {error ? (
        <Text variant="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small">{hint}</Text>
      ) : null}
    </View>
  );
}

export function TextField({
  label,
  error,
  hint,
  style,
  ...props
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, focused && styles.focused, !!error && styles.invalid, style]}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        {...props}
      />
    </FieldShell>
  );
}

export type Option<T extends string> = { value: T; label: string; description?: string };

/** Mobilde rahat seçim: dokununca tam ekran liste açılır. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = "Seç",
  error,
  hint,
}: {
  label: string;
  value: T | null | undefined;
  options: Option<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string | null;
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected?.label ?? placeholder }}
        onPress={() => setOpen(true)}
        style={[styles.input, styles.select, !!error && styles.invalid]}
      >
        <Text style={!selected && { color: colors.muted }} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Kapat" />
        <View style={styles.sheet}>
          <Text variant="heading" style={{ marginBottom: space.sm }}>
            {label}
          </Text>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.value === value }}
                onPress={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surface2 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={item.value === value && { color: colors.accent, fontWeight: "700" }}>{item.label}</Text>
                  {item.description ? <Text variant="small">{item.description}</Text> : null}
                </View>
                {item.value === value ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </FieldShell>
  );
}

/** Birkaç seçenek için yan yana düğmeler (RSVP, rol…). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T | null | undefined;
  options: { value: T; label: string; color?: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="radiogroup">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={[
              styles.segment,
              active && { backgroundColor: o.color ?? colors.accent, borderColor: o.color ?? colors.accent },
              disabled && { opacity: 0.5 },
            ]}
          >
            <Text style={[styles.segmentText, active && { color: colors.accentFg }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600" },
  input: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.fg,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.danger },
  select: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    maxHeight: "70%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space.lg,
    paddingBottom: space.xl,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
  },
  segmented: { flexDirection: "row", gap: 8 },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  segmentText: { fontWeight: "700", fontSize: 14 },
});
