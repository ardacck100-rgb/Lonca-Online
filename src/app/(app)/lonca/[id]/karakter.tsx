import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, ErrorState, Loading, Screen, SelectField, TextField } from "@/components/ui";
import { ARCHETYPE_LABELS } from "@/features/games/define";
import type { CharacterAttributes } from "@/features/games/member-fields";
import { useGuild } from "@/features/guilds/guild-context";
import { getCharacter, type Character } from "@/features/members/queries";
import { rpc } from "@/lib/api";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

/** Karakter ekleme/düzenleme. Parametreler: memberId (ekleme) ya da characterId (düzenleme). */
export default function CharacterFormScreen() {
  const { memberId, characterId } = useLocalSearchParams<{ memberId?: string; characterId?: string }>();
  const q = useQuery(async () => (characterId ? getCharacter(characterId) : null), [characterId]);
  if (q.loading) return <Loading />;
  if (q.error) return <ErrorState message={q.error} onRetry={q.reload} />;
  if (characterId && !q.data) return <ErrorState message="Karakter bulunamadı." />;
  return <CharacterForm memberId={q.data?.member_id ?? memberId ?? ""} character={q.data ?? null} />;
}

function CharacterForm({ memberId, character }: { memberId: string; character: Character | null }) {
  const { template, classes, memberFields, reload } = useGuild();
  const [name, setName] = useState(character?.name ?? "");
  const [classId, setClassId] = useState<string | null>(character?.class_id ?? null);
  const [level, setLevel] = useState(character ? String(character.level) : "");
  const [attrs, setAttrs] = useState<CharacterAttributes>(character?.attributes ?? {});
  const form = useSubmit(["name", "classId", "level"]);

  async function submit() {
    const id = await form.submit(() =>
      rpc("save_character", {
        p_member_id: memberId,
        p_character_id: character?.id ?? (null as unknown as string),
        p_name: name,
        p_class_id: classId ?? (null as unknown as string),
        p_level: level.trim() === "" ? (null as unknown as number) : Number(level),
        p_attributes: attrs,
      }),
    );
    if (id) {
      reload();
      router.back();
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: character ? "Karakteri düzenle" : "Karakter ekle" }} />
      <Screen>
        <Card style={{ gap: space.lg }}>
          <Banner message={form.formError} />
          <TextField label="Oyun içi isim" value={name} onChangeText={setName} error={form.fieldError("name")} autoCapitalize="none" autoCorrect={false} maxLength={24} />
          <SelectField
            label="Sınıf"
            value={classId}
            onChange={setClassId}
            error={form.fieldError("classId")}
            placeholder="Sınıf seç"
            options={classes.map((c) => ({ value: c.id, label: c.name, description: ARCHETYPE_LABELS[c.archetype] }))}
          />
          <TextField
            label="Level"
            value={level}
            onChangeText={(v) => setLevel(v.replace(/[^0-9]/g, ""))}
            error={form.fieldError("level")}
            keyboardType="number-pad"
            inputMode="numeric"
            hint={`${template.min_level}-${template.max_level} arası`}
            maxLength={4}
          />
          {memberFields.map((f) =>
            f.type === "select" ? (
              <SelectField
                key={f.key}
                label={f.required ? f.label : `${f.label} (isteğe bağlı)`}
                value={(attrs[f.key] as string | undefined) ?? null}
                onChange={(v) => setAttrs({ ...attrs, [f.key]: v })}
                error={form.fieldError(`attr.${f.key}`)}
                options={f.options}
              />
            ) : (
              <TextField
                key={f.key}
                label={f.required ? f.label : `${f.label} (isteğe bağlı)`}
                value={attrs[f.key] === undefined ? "" : String(attrs[f.key])}
                onChangeText={(v) => setAttrs({ ...attrs, [f.key]: f.type === "number" ? v.replace(/[^0-9]/g, "") : v })}
                error={form.fieldError(`attr.${f.key}`)}
                keyboardType={f.type === "number" ? "number-pad" : "default"}
                hint={f.type === "number" && f.max !== undefined ? `${f.min ?? 0}-${f.max} arası` : undefined}
              />
            ),
          )}
          <Button title={character ? "Kaydet" : "Karakteri ekle"} onPress={submit} loading={form.pending} />
        </Card>
      </Screen>
    </>
  );
}
