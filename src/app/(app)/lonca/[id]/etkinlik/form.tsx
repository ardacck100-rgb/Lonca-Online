import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, ErrorState, Loading, Screen, SelectField, Text, TextField } from "@/components/ui";
import { DateTimeField } from "@/features/events/date-time-field";
import { EVENT_TYPE_LABELS, EVENT_TYPES, type EventType } from "@/features/events/labels";
import { getEvent, type EventOverview } from "@/features/events/queries";
import { useGuild } from "@/features/guilds/guild-context";
import { syncNotifications } from "@/features/notifications/sync";
import { rpc } from "@/lib/api";
import { addDays, dayKey, utcToZonedInput, zonedInputToUtc } from "@/lib/datetime";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

const DURATIONS = [20, 30, 45, 60, 70, 90, 120, 180, 240];
const REPEATS = [2, 3, 4, 6, 8, 12];

function durationLabel(min: number) {
  if (min < 60) return `${min} dakika`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} saat ${m} dakika` : `${h} saat`;
}

export default function EventFormScreen() {
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const q = useQuery(async () => (eventId ? getEvent(eventId) : null), [eventId]);
  if (q.loading) return <Loading />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (eventId && !q.data) return <ErrorState message="Etkinlik bulunamadı." />;
  return <EventForm event={q.data ?? null} />;
}

function EventForm({ event }: { event: EventOverview | null }) {
  const { guild, template, eventPresets } = useGuild();
  const tz = guild.timezone;
  const initialStart = event ? utcToZonedInput(new Date(event.starts_at!), tz) : `${dayKey(addDays(new Date(), 1), tz)}T21:00`;
  const initialDuration =
    event?.ends_at && event.starts_at
      ? Math.round((Date.parse(event.ends_at) - Date.parse(event.starts_at)) / 60_000)
      : null;

  const [presetKey, setPresetKey] = useState<string>(event?.preset_key ?? "");
  const [title, setTitle] = useState(event?.title ?? "");
  const [type, setType] = useState<EventType>(event?.type ?? "raid");
  const [date, setDate] = useState(initialStart.slice(0, 10));
  const [time, setTime] = useState(initialStart.slice(11, 16));
  const [duration, setDuration] = useState<string>(initialDuration ? String(initialDuration) : "");
  const [location, setLocation] = useState(event?.location ?? "");
  const [minLevel, setMinLevel] = useState(event?.min_level ? String(event.min_level) : "");
  const [capacity, setCapacity] = useState(event?.capacity ? String(event.capacity) : "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [repeat, setRepeat] = useState("1");
  const form = useSubmit(["title", "type", "startsAt", "durationMinutes", "presetKey", "location", "description", "minLevel", "capacity", "repeatWeeks"]);

  const durations = [...new Set([...DURATIONS, ...(initialDuration ? [initialDuration] : [])])].sort((a, b) => a - b);

  function applyPreset(key: string) {
    setPresetKey(key);
    const p = eventPresets.find((x) => x.key === key);
    if (!p) return;
    setTitle(p.name);
    setType(p.type);
    setDuration(p.durationMinutes ? String(p.durationMinutes) : "");
    setMinLevel(p.minLevel ? String(p.minLevel) : "");
  }

  async function submit() {
    const startsAt = zonedInputToUtc(`${date}T${time}`, tz);
    const toInt = (v: string) => (v.trim() === "" ? undefined : Number(v));
    const id = await form.submit(() =>
      rpc("save_event", {
        p_guild_id: guild.id,
        p_event_id: event?.id ?? (null as unknown as string),
        p_title: title,
        p_type: type,
        p_starts_at: startsAt?.toISOString() ?? (null as unknown as string),
        p_duration_minutes: toInt(duration),
        p_preset_key: presetKey || undefined,
        p_location: location || undefined,
        p_description: description || undefined,
        p_min_level: toInt(minLevel),
        p_capacity: toInt(capacity),
        p_repeat_weeks: event ? 0 : Number(repeat) - 1,
      }),
    );
    if (!id) return;
    void syncNotifications();
    if (event) router.back();
    else router.replace({ pathname: "/lonca/[id]/etkinlik/[eventId]", params: { id: guild.id, eventId: id } });
  }

  return (
    <>
      <Stack.Screen options={{ title: event ? "Etkinliği düzenle" : "Yeni etkinlik" }} />
      <Screen>
        <Card style={{ gap: space.lg }}>
          <Banner message={form.formError} />
          {eventPresets.length ? (
            <SelectField
              label={`${template.name} etkinliği`}
              value={presetKey}
              onChange={applyPreset}
              error={form.fieldError("presetKey")}
              placeholder="Hazır etkinlik seç (isteğe bağlı)"
              hint="Seçince başlık, tür, süre ve min. level dolar."
              options={[
                { value: "", label: "Özel etkinlik" },
                ...eventPresets.map((p) => ({
                  value: p.key,
                  label: p.name,
                  description: [p.durationMinutes ? durationLabel(p.durationMinutes) : null, p.minLevel ? `Min. Lv ${p.minLevel}` : null, p.note]
                    .filter(Boolean)
                    .join(" · "),
                })),
              ]}
            />
          ) : null}
          <TextField label="Başlık" value={title} onChangeText={setTitle} error={form.fieldError("title")} maxLength={80} />
          <SelectField
            label="Tür"
            value={type}
            onChange={setType}
            error={form.fieldError("type")}
            options={EVENT_TYPES.map((t) => ({ value: t, label: EVENT_TYPE_LABELS[t] }))}
          />
          <DateTimeField
            timeZone={tz}
            date={date}
            time={time}
            onDate={setDate}
            onTime={setTime}
            error={form.fieldError("startsAt")}
          />
          {event ? (
            event.series_id ? (
              <Text variant="small">Bu etkinlik haftalık bir serinin parçası; değişiklik yalnızca bu haftaya uygulanır.</Text>
            ) : null
          ) : (
            <SelectField
              label="Tekrar"
              value={repeat}
              onChange={setRepeat}
              error={form.fieldError("repeatWeeks")}
              hint="Her hafta aynı gün ve saatte ayrı etkinlikler oluşturulur."
              options={[
                { value: "1", label: "Tekrarlama" },
                ...REPEATS.map((n) => ({ value: String(n), label: `Her hafta, ${n} hafta boyunca` })),
              ]}
            />
          )}
          <SelectField
            label="Süre"
            value={duration}
            onChange={setDuration}
            error={form.fieldError("durationMinutes")}
            options={[{ value: "", label: "Belirtme" }, ...durations.map((d) => ({ value: String(d), label: durationLabel(d) }))]}
          />
          <TextField label="Yer (isteğe bağlı)" value={location} onChangeText={setLocation} error={form.fieldError("location")} placeholder="ör. Ronark Land, Kanal 1" maxLength={80} />
          <TextField
            label="Minimum level (isteğe bağlı)"
            value={minLevel}
            onChangeText={(v) => setMinLevel(v.replace(/[^0-9]/g, ""))}
            error={form.fieldError("minLevel")}
            keyboardType="number-pad"
            hint={`En fazla ${template.max_level}`}
            maxLength={4}
          />
          <TextField
            label="Kontenjan (isteğe bağlı)"
            value={capacity}
            onChangeText={(v) => setCapacity(v.replace(/[^0-9]/g, ""))}
            error={form.fieldError("capacity")}
            keyboardType="number-pad"
            hint={`Party ${template.party_size} kişi`}
            maxLength={3}
          />
          <TextField
            label="Açıklama (isteğe bağlı)"
            value={description}
            onChangeText={setDescription}
            error={form.fieldError("description")}
            multiline
            style={{ minHeight: 96, paddingTop: 12, textAlignVertical: "top" }}
            maxLength={1000}
          />
          <Button title={event ? "Kaydet" : Number(repeat) > 1 ? `${repeat} etkinlik oluştur` : "Etkinliği oluştur"} onPress={submit} loading={form.pending} />
        </Card>
        <Text variant="small" style={{ textAlign: "center" }}>
          Saatler {tz} saat dilimine göre.
        </Text>
      </Screen>
    </>
  );
}
