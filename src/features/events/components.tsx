import { Pressable, StyleSheet, View } from "react-native";
import { Badge, Row, Text } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { formatDayHeading, formatTime } from "@/lib/datetime";
import { colors, radius, space, tone } from "@/lib/theme";
import { ATTENDANCE_LABELS, EVENT_TYPE_LABELS, EVENT_TYPE_TONES } from "./labels";
import type { EventOverview } from "./queries";

export const ATTENDANCE_COLORS = { going: colors.success, maybe: colors.warning, declined: colors.danger } as const;

export function EventCard({ event, onPress }: { event: EventOverview; onPress: () => void }) {
  const { guild } = useGuild();
  const starts = new Date(event.starts_at!);
  const cancelled = event.status === "cancelled";
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.time}>
        <Text style={{ fontWeight: "800", fontVariant: ["tabular-nums"] }}>{formatTime(starts, guild.timezone)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[{ fontWeight: "700" }, cancelled && styles.cancelled]} numberOfLines={2}>
          {event.title}
        </Text>
        <Row style={{ flexWrap: "wrap" }}>
          {cancelled ? <Badge label="İptal" color={colors.danger} /> : <Badge label={EVENT_TYPE_LABELS[event.type!]} color={tone(EVENT_TYPE_TONES[event.type!])} />}
          <Text variant="small">
            {event.going_count} katılıyor{event.capacity ? ` / ${event.capacity}` : ""}
            {event.maybe_count ? ` · ${event.maybe_count} belki` : ""}
          </Text>
        </Row>
        {event.my_status ? (
          <Text variant="small" style={{ color: ATTENDANCE_COLORS[event.my_status] }}>
            Sen: {ATTENDANCE_LABELS[event.my_status]}
          </Text>
        ) : !cancelled ? (
          <Text variant="small" style={{ color: colors.accent }}>
            Yanıt vermedin
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Etkinlikleri lonca saatine göre günlere ayırarak listeler. */
export function Agenda({ events, onOpen }: { events: EventOverview[]; onOpen: (id: string) => void }) {
  const { guild } = useGuild();
  const groups: { key: string; date: Date; items: EventOverview[] }[] = [];
  for (const e of events) {
    const date = new Date(e.starts_at!);
    const key = formatDayHeading(date, guild.timezone);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(e);
    else groups.push({ key, date, items: [e] });
  }
  return (
    <View style={{ gap: space.lg }}>
      {groups.map((g) => (
        <View key={g.key} style={{ gap: space.sm }}>
          <Text variant="label">{g.key}</Text>
          {g.items.map((e) => (
            <EventCard key={e.id} event={e} onPress={() => onOpen(e.id!)} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: space.md,
    padding: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { borderColor: colors.accent },
  time: {
    width: 58,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface2,
    borderRadius: radius.sm,
  },
  cancelled: { textDecorationLine: "line-through", color: colors.muted },
});
