import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Badge, Row, Text } from "@/components/ui";
import { ARCHETYPE_SHORT_LABELS, ARCHETYPES } from "@/features/games/define";
import { useGuild } from "@/features/guilds/guild-context";
import { ROLE_LABELS } from "@/features/guilds/permissions";
import { colors, radius, space, tone } from "@/lib/theme";
import type { MemberOverview } from "./queries";

export function ClassBadge({ classId }: { classId: string | null | undefined }) {
  const { classById } = useGuild();
  const c = classId ? classById.get(classId) : undefined;
  if (!c) return null;
  return <Badge label={c.name} color={tone(c.color)} />;
}

export function RoleBadge({ role }: { role: MemberOverview["role"] }) {
  if (!role || role === "member") return null;
  return <Badge label={ROLE_LABELS[role]} color={role === "leader" ? colors.accent : colors.fg} />;
}

export function MemberRow({ member, onPress }: { member: MemberOverview; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={{ flex: 1, gap: 4 }}>
        <Row style={{ flexWrap: "wrap" }}>
          <Text style={{ fontWeight: "700" }} numberOfLines={1}>
            {member.main_character_name ?? member.name}
          </Text>
          <RoleBadge role={member.role} />
          {member.is_placeholder ? <Badge label="Hesapsız" /> : null}
        </Row>
        <Row style={{ flexWrap: "wrap" }}>
          {member.main_character_name ? (
            <>
              <ClassBadge classId={member.main_character_class_id} />
              <Text variant="small" style={{ fontVariant: ["tabular-nums"] }}>
                Lv {member.main_character_level}
              </Text>
              {(member.character_count ?? 0) > 1 ? <Text variant="small">+{(member.character_count ?? 1) - 1} alt</Text> : null}
              {member.main_character_name !== member.name ? (
                <Text variant="small" numberOfLines={1}>
                  · {member.name}
                </Text>
              ) : null}
            </>
          ) : (
            <Text variant="small">Karakter eklenmemiş</Text>
          )}
        </Row>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Ana karakterlerin arketip dağılımı: party dengesine hızlı bakış. */
export function ArchetypeSummary({ members }: { members: MemberOverview[] }) {
  const { classById } = useGuild();
  const counts = Object.fromEntries(ARCHETYPES.map((a) => [a, 0])) as Record<(typeof ARCHETYPES)[number], number>;
  for (const m of members) {
    const c = m.main_character_class_id ? classById.get(m.main_character_class_id) : undefined;
    if (c) counts[c.archetype] += 1;
  }
  return (
    <View style={styles.summary}>
      {ARCHETYPES.map((a) => (
        <View key={a} style={styles.summaryCell}>
          <Text style={{ fontSize: 20, fontWeight: "800" }}>{counts[a]}</Text>
          <Text variant="small" numberOfLines={1}>
            {ARCHETYPE_SHORT_LABELS[a]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { borderColor: colors.accent },
  summary: { flexDirection: "row", gap: space.xs },
  summaryCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: space.sm,
    backgroundColor: colors.surface2,
    borderRadius: radius.sm,
  },
});
