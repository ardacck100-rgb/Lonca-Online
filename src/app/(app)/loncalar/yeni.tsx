import { router } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, ErrorState, Loading, Screen, SelectField, Text, TextField } from "@/components/ui";
import { listTemplates } from "@/features/guilds/queries";
import { rpc } from "@/lib/api";
import { COMMON_TIMEZONES } from "@/lib/datetime";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

export default function CreateGuildScreen() {
  const templates = useQuery(listTemplates, []);
  const [gameKey, setGameKey] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [serverName, setServerName] = useState("");
  const [timezone, setTimezone] = useState("Europe/Istanbul");
  const form = useSubmit(["name", "gameKey", "serverName", "timezone"]);

  if (templates.loading) return <Loading />;
  if (!templates.data) return <ErrorState message={templates.error ?? ""} onRetry={templates.reload} />;

  const selected = templates.data.find((t) => t.key === gameKey);

  async function submit() {
    const id = await form.submit(() =>
      rpc("create_guild", {
        p_name: name,
        p_game_key: gameKey ?? "",
        p_server_name: serverName || undefined,
        p_timezone: timezone,
      }),
    );
    if (id) router.replace({ pathname: "/lonca/[id]", params: { id } });
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Banner message={form.formError} />
        <SelectField
          label="Oyun"
          value={gameKey}
          onChange={setGameKey}
          error={form.fieldError("gameKey")}
          placeholder="Oyun seç"
          options={templates.data.map((t) => ({
            value: t.key,
            label: t.name,
            description: `${t.game_classes.length} sınıf · Level ${t.min_level}-${t.max_level}`,
          }))}
        />
        {selected ? (
          <Text variant="small">
            Sınıflar: {selected.game_classes.map((c) => c.name).join(", ")}
          </Text>
        ) : null}
        <TextField label="Lonca adı" value={name} onChangeText={setName} error={form.fieldError("name")} maxLength={40} />
        <TextField
          label="Sunucu (isteğe bağlı)"
          value={serverName}
          onChangeText={setServerName}
          error={form.fieldError("serverName")}
          placeholder="ör. Zero, Ares"
          maxLength={40}
        />
        <SelectField
          label="Saat dilimi"
          value={timezone}
          onChange={setTimezone}
          error={form.fieldError("timezone")}
          options={COMMON_TIMEZONES.map((tz) => ({ value: tz, label: tz.replace("_", " ") }))}
          hint="Etkinlik saatleri bu dilime göre gösterilir."
        />
        <Button title="Loncayı kur" onPress={submit} loading={form.pending} />
      </Card>
      <Text variant="small" style={{ textAlign: "center" }}>
        Oyun sonradan değiştirilemez: sınıflar ve level aralığı oyuna göre belirlenir.
      </Text>
    </Screen>
  );
}
