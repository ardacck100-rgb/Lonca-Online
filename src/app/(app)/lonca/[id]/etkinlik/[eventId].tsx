import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, Segmented, SectionTitle, SelectField, Text } from "@/components/ui";
import { ATTENDANCE_COLORS } from "@/features/events/components";
import { ATTENDANCE, ATTENDANCE_LABELS, EVENT_TYPE_LABELS, EVENT_TYPE_TONES, type AttendanceStatus } from "@/features/events/labels";
import { getEvent, listAttendances } from "@/features/events/queries";
import { useGuild } from "@/features/guilds/guild-context";
import { ClassBadge } from "@/features/members/components";
import { syncNotifications } from "@/features/notifications/sync";
import { listCharacters, listCharactersByIds, listMembers, type Character, type MemberOverview } from "@/features/members/queries";
import { rpc } from "@/lib/api";
import { formatDateTime, formatRelative, formatTime } from "@/lib/datetime";
import { choose, confirm } from "@/lib/dialogs";
import { colors, space, tone } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

const RSVP_OPTIONS = ATTENDANCE.map((s) => ({ value: s, label: ATTENDANCE_LABELS[s], color: ATTENDANCE_COLORS[s] }));

export default function EventScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const ctx = useGuild();
  const q = useQuery(async () => {
    const [event, attendances, members, myCharacters] = await Promise.all([
      getEvent(eventId),
      listAttendances(eventId),
      listMembers(ctx.guild.id),
      listCharacters(ctx.me.memberId),
    ]);
    const ids = [...new Set(attendances.map((a) => a.character_id).filter((x): x is string => !!x))];
    const chars = await listCharactersByIds(ids);
    return { event, attendances, members, myCharacters, charById: new Map(chars.map((c) => [c.id, c])) };
  }, [eventId, ctx.guild.id, ctx.me.memberId]);
  const rsvp = useSubmit();
  const manage = useSubmit();
  const [characterId, setCharacterId] = useState<string | null>(null);

  if (q.loading) return <Loading />;
  if (!q.data) return <ErrorState message={q.error ?? ""} onRetry={q.reload} />;
  const { event, attendances, members, myCharacters, charById } = q.data;
  if (!event) return <EmptyState title="Etkinlik bulunamadı" />;

  const tz = ctx.guild.timezone;
  const starts = new Date(event.starts_at!);
  const ends = event.ends_at ? new Date(event.ends_at) : null;
  const cancelled = event.status === "cancelled";
  const preset = ctx.eventPresets.find((p) => p.key === event.preset_key);
  const memberById = new Map(members.map((m) => [m.id!, m]));
  const mine = attendances.find((a) => a.member_id === ctx.me.memberId);
  const selectedCharacter = characterId ?? mine?.character_id ?? myCharacters.find((c) => c.is_main)?.id ?? null;
  const placeholders = members.filter((m) => m.is_placeholder);

  async function answer(status: AttendanceStatus, memberId?: string) {
    const res = await rsvp.submit(() =>
      rpc("set_attendance", {
        p_event_id: event!.id!,
        p_status: status,
        ...(memberId ? { p_member_id: memberId } : { p_character_id: selectedCharacter ?? undefined }),
      }),
    );
    if (res === undefined) return;
    q.reload();
    void syncNotifications();
  }

  async function toggleCancel() {
    const next = cancelled ? "scheduled" : "cancelled";
    if (next === "cancelled" && !(await confirm("Etkinliği iptal et", "Üyeler etkinliği iptal edilmiş olarak görür.", "İptal et"))) return;
    const res = await manage.submit(() => rpc("set_event_status", { p_event_id: event!.id!, p_status: next }));
    if (res === undefined) return;
    q.reload();
    void syncNotifications();
  }

  async function remove() {
    let scope: "one" | "following" | null;
    if (event!.series_id) {
      scope = await choose("Etkinliği sil", "Bu etkinlik haftalık bir serinin parçası. Katılım yanıtları da silinir.", [
        { value: "one", label: "Sadece bunu" },
        { value: "following", label: "Bunu ve sonrakileri", destructive: true },
      ]);
    } else {
      scope = (await confirm("Etkinliği sil", "Etkinlik ve tüm katılım yanıtları silinir.", "Sil")) ? "one" : null;
    }
    if (!scope) return;
    const res = await manage.submit(() => rpc("delete_event", { p_event_id: event!.id!, p_scope: scope }));
    if (res === undefined) return;
    void syncNotifications();
    router.back();
  }

  return (
    <>
      <Stack.Screen options={{ title: event.title ?? "Etkinlik" }} />
      <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
        <Card>
          <Row style={{ flexWrap: "wrap" }}>
            {cancelled ? <Badge label="İptal edildi" color={colors.danger} /> : null}
            <Badge label={EVENT_TYPE_LABELS[event.type!]} color={tone(EVENT_TYPE_TONES[event.type!])} />
            {preset && preset.name !== event.title ? <Badge label={preset.name} /> : null}
            {event.series_id ? <Badge label="Haftalık" color={colors.accent} /> : null}
          </Row>
          <Text variant="title" style={cancelled && { textDecorationLine: "line-through" }}>
            {event.title}
          </Text>
          <Text style={{ fontWeight: "700" }}>
            {formatDateTime(starts, tz)}
            {ends ? ` – ${formatTime(ends, tz)}` : ""}
          </Text>
          <Text variant="small">{formatRelative(starts)}</Text>
          {event.location ? <Text variant="muted">📍 {event.location}</Text> : null}
          <Row style={{ flexWrap: "wrap" }}>
            {event.min_level ? <Badge label={`Min. Lv ${event.min_level}`} color={colors.warning} /> : null}
            {event.capacity ? <Badge label={`Kontenjan ${event.going_count}/${event.capacity}`} /> : null}
          </Row>
          {event.description ? <Text>{event.description}</Text> : null}
          {preset?.note ? <Text variant="small">{preset.note}</Text> : null}
        </Card>

        {!cancelled ? (
          <Card style={{ gap: space.md }}>
            <Text variant="heading">Geliyor musun?</Text>
            {myCharacters.length > 1 ? (
              <SelectField
                label="Hangi karakterle?"
                value={selectedCharacter}
                onChange={setCharacterId}
                options={myCharacters.map((c) => ({
                  value: c.id,
                  label: `${c.name} · ${ctx.classById.get(c.class_id)?.name ?? ""} · Lv ${c.level}`,
                }))}
              />
            ) : null}
            <Segmented value={mine?.status ?? null} options={RSVP_OPTIONS} onChange={(s) => answer(s)} disabled={rsvp.pending} />
            <Banner message={rsvp.formError} />
          </Card>
        ) : null}

        {ATTENDANCE.map((status) => {
          const list = attendances.filter((a) => a.status === status);
          if (!list.length) return null;
          return (
            <View key={status} style={{ gap: space.sm }}>
              <SectionTitle>{`${ATTENDANCE_LABELS[status]} (${list.length})`}</SectionTitle>
              <Card style={{ gap: space.md }}>
                {list.map((a) => {
                  const m = memberById.get(a.member_id);
                  return (
                    <Row key={a.member_id} style={{ justifyContent: "space-between" }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontWeight: "600" }} numberOfLines={1}>
                          {m?.name ?? "Ayrılmış üye"}
                        </Text>
                        {a.note ? <Text variant="small">{a.note}</Text> : null}
                      </View>
                      <CharacterChip character={a.character_id ? charById.get(a.character_id) : undefined} member={m} />
                    </Row>
                  );
                })}
              </Card>
            </View>
          );
        })}

        {ctx.can("event.manage") && placeholders.length && !cancelled ? (
          <>
            <SectionTitle>Hesapsız üyeler adına</SectionTitle>
            <Card style={{ gap: space.md }}>
              {placeholders.map((m) => (
                <View key={m.id} style={{ gap: space.xs }}>
                  <Text style={{ fontWeight: "600" }}>{m.name}</Text>
                  <Segmented
                    value={attendances.find((a) => a.member_id === m.id)?.status ?? null}
                    options={RSVP_OPTIONS}
                    onChange={(s) => answer(s, m.id!)}
                    disabled={rsvp.pending}
                  />
                </View>
              ))}
            </Card>
          </>
        ) : null}

        {ctx.can("event.manage") ? (
          <>
            <SectionTitle>Yönetim</SectionTitle>
            <Banner message={manage.formError} />
            <Button
              title="Düzenle"
              variant="secondary"
              onPress={() => router.push({ pathname: "/lonca/[id]/etkinlik/form", params: { id: ctx.guild.id, eventId: event.id! } })}
            />
            <Button title={cancelled ? "İptali geri al" : "İptal et"} variant="secondary" onPress={toggleCancel} />
            <Button title="Sil" variant="danger" onPress={remove} />
          </>
        ) : null}
      </Screen>
    </>
  );
}

/** Katılımcının seçtiği karakter; seçmediyse ana karakteri. */
function CharacterChip({ character, member }: { character: Character | undefined; member: MemberOverview | undefined }) {
  const name = character?.name ?? member?.main_character_name;
  if (!name) return null;
  return (
    <Row>
      <Text variant="small">{name}</Text>
      <ClassBadge classId={character?.class_id ?? member?.main_character_class_id} />
      <Text variant="small">Lv {character?.level ?? member?.main_character_level}</Text>
    </Row>
  );
}
