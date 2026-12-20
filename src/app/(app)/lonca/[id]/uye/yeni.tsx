import { router } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, Screen, Text, TextField } from "@/components/ui";
import { useGuild } from "@/features/guilds/guild-context";
import { rpc } from "@/lib/api";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";

/** Uygulamayı kullanmayan oyuncuyu listeye ekleme (karakter ve katılım onun adına girilir). */
export default function AddPlaceholderScreen() {
  const { guild } = useGuild();
  const [name, setName] = useState("");
  const form = useSubmit(["displayName"]);

  async function submit() {
    const memberId = await form.submit(() => rpc("add_placeholder_member", { p_guild_id: guild.id, p_display_name: name }));
    if (memberId) router.replace({ pathname: "/lonca/[id]/karakter", params: { id: guild.id, memberId } });
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Text variant="muted">
          Uygulamayı kullanmayan bir oyuncuyu listeye ekle. Karakterini ve etkinlik katılımını sen girersin; sonra
          isterse kişiye özel davetle bu kaydı sahiplenir.
        </Text>
        <Banner message={form.formError} />
        <TextField label="İsim" value={name} onChangeText={setName} error={form.fieldError("displayName")} maxLength={32} onSubmitEditing={submit} />
        <Button title="Ekle ve karakter gir" onPress={submit} loading={form.pending} />
      </Card>
    </Screen>
  );
}
