import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { Button, EmptyState, ErrorState, Loading, Screen, Text, TextField } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { MemberRow } from "@/features/members/components";
import { listMembers } from "@/features/members/queries";
import { colors, space } from "@/lib/theme";
import { useQuery } from "@/lib/use-query";

export default function MembersScreen() {
  const { guild, classes, can } = useGuild();
  const q = useQuery(() => listMembers(guild.id), [guild.id]);
  const [search, setSearch] = useState("");
  const [classId, setClassId] = useState<string | null>(null);

  if (q.loading) return <Loading />;
  if (!q.data) return <ErrorState message={q.error ?? ""} onRetry={q.reload} />;

  const needle = search.trim().toLocaleLowerCase("tr");
  const filtered = q.data.filter(
    (m) =>
      (!classId || m.main_character_class_id === classId) &&
      (!needle ||
        (m.name ?? "").toLocaleLowerCase("tr").includes(needle) ||
        (m.main_character_name ?? "").toLocaleLowerCase("tr").includes(needle)),
  );

  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
      <TextField label="Ara" value={search} onChangeText={setSearch} placeholder="İsim ya da karakter" autoCorrect={false} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {[{ id: null as string | null, name: "Tümü" }, ...classes].map((c) => {
          const active = classId === c.id;
          return (
            <Pressable
              key={c.id ?? "all"}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setClassId(c.id)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accent : colors.surface,
              }}
            >
              <Text style={{ fontWeight: "600", color: active ? colors.accentFg : colors.fg }}>{c.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text variant="small">
        {filtered.length} / {q.data.length} üye
      </Text>
      {filtered.length ? (
        filtered.map((m) => (
          <MemberRow
            key={m.id}
            member={m}
            onPress={() => router.push({ pathname: "/lonca/[id]/uye/[memberId]", params: { id: guild.id, memberId: m.id! } })}
          />
        ))
      ) : (
        <EmptyState title="Eşleşen üye yok" />
      )}
      {can("invite.manage") ? (
        <>
          <Button title="Davet et" onPress={() => router.push({ pathname: "/lonca/[id]/davetler", params: { id: guild.id } })} />
          <Button
            title="Hesapsız üye ekle"
            variant="secondary"
            onPress={() => router.push({ pathname: "/lonca/[id]/uye/yeni", params: { id: guild.id } })}
          />
        </>
      ) : null}
    </Screen>
  );
}
