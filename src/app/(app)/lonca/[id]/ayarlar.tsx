import { router } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, Screen, SectionTitle, SelectField, Text, TextField } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { rpc } from "@/lib/api";
import { COMMON_TIMEZONES } from "@/lib/datetime";
import { confirm } from "@/lib/dialogs";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";

export default function GuildSettingsScreen() {
  const { guild, template, reload } = useGuild();
  const [name, setName] = useState(guild.name);
  const [serverName, setServerName] = useState(guild.server_name ?? "");
  const [timezone, setTimezone] = useState(guild.timezone);
  const [description, setDescription] = useState(guild.description ?? "");
  const [saved, setSaved] = useState(false);
  const form = useSubmit(["name", "serverName", "timezone", "description"]);
  const danger = useSubmit();
  const zones = COMMON_TIMEZONES.includes(guild.timezone) ? COMMON_TIMEZONES : [guild.timezone, ...COMMON_TIMEZONES];

  async function save() {
    setSaved(false);
    const res = await form.submit(() =>
      rpc("update_guild", {
        p_guild_id: guild.id,
        p_name: name,
        p_server_name: serverName || undefined,
        p_timezone: timezone,
        p_description: description || undefined,
      }),
    );
    if (res !== undefined) {
      setSaved(true);
      reload();
    }
  }

  async function remove() {
    if (!(await confirm("Loncayı sil", `${guild.name} ve tüm üye, karakter ve etkinlik kayıtları kalıcı olarak silinir.`, "Sil"))) return;
    const res = await danger.submit(() => rpc("delete_guild", { p_guild_id: guild.id }));
    if (res !== undefined) router.navigate("/");
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Banner message={form.formError} />
        <Banner message={saved ? "Kaydedildi." : null} tone="success" />
        <Text variant="small">Oyun: {template.name} (değiştirilemez)</Text>
        <TextField label="Lonca adı" value={name} onChangeText={setName} error={form.fieldError("name")} maxLength={40} />
        <TextField label="Sunucu" value={serverName} onChangeText={setServerName} error={form.fieldError("serverName")} maxLength={40} />
        <SelectField label="Saat dilimi" value={timezone} onChange={setTimezone} error={form.fieldError("timezone")} options={zones.map((z) => ({ value: z, label: z }))} />
        <TextField
          label="Açıklama"
          value={description}
          onChangeText={setDescription}
          error={form.fieldError("description")}
          multiline
          style={{ minHeight: 96, paddingTop: 12, textAlignVertical: "top" }}
          maxLength={500}
        />
        <Button title="Kaydet" onPress={save} loading={form.pending} />
      </Card>
      <SectionTitle>Tehlikeli bölge</SectionTitle>
      <Banner message={danger.formError} />
      <Button title="Loncayı sil" variant="danger" onPress={remove} loading={danger.pending} />
    </Screen>
  );
}
