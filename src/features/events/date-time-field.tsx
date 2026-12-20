import { Pressable, ScrollView, View } from "react-native";
import { FieldShell, SelectField, Text } from "@/components/ui";
import { upcomingDays } from "@/lib/datetime";
import { colors, radius, space } from "@/lib/theme";

const pad = (n: number) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: pad(h), label: pad(h) }));
const MINUTES = Array.from({ length: 12 }, (_, i) => ({ value: pad(i * 5), label: pad(i * 5) }));

/**
 * Tarih + saat seçimi, klavyesiz: önümüzdeki 60 gün kaydırılabilir çipler, saat ve dakika listeden
 * (5 dakikalık adımlar). Değerler lonca saat diliminde: date "YYYY-MM-DD", time "HH:MM".
 */
export function DateTimeField({
  timeZone,
  date,
  time,
  onDate,
  onTime,
  error,
}: {
  timeZone: string;
  date: string;
  time: string;
  onDate: (v: string) => void;
  onTime: (v: string) => void;
  error?: string | null;
}) {
  const days = upcomingDays(timeZone, 60);
  if (date && !days.some((d) => d.key === date)) days.unshift({ key: date, label: date.split("-").reverse().join(".") });
  const [hour = "21", minute = "00"] = time.split(":");
  const minutes = MINUTES.some((m) => m.value === minute) ? MINUTES : [...MINUTES, { value: minute, label: minute }];

  return (
    <View style={{ gap: space.md }}>
      <FieldShell label="Gün" error={error}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {days.map((d) => {
            const active = d.key === date;
            return (
              <Pressable
                key={d.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${d.label} ${d.key}`}
                onPress={() => onDate(d.key)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                  backgroundColor: active ? colors.accent : colors.surface,
                }}
              >
                <Text style={{ fontWeight: "700", color: active ? colors.accentFg : colors.fg }}>{d.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </FieldShell>
      <View style={{ flexDirection: "row", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <SelectField label="Saat" value={hour} onChange={(h) => onTime(`${h}:${minute}`)} options={HOURS} />
        </View>
        <View style={{ flex: 1 }}>
          <SelectField label="Dakika" value={minute} onChange={(m) => onTime(`${hour}:${m}`)} options={minutes} />
        </View>
      </View>
      <Text variant="small">Lonca saati ({timeZone})</Text>
    </View>
  );
}
