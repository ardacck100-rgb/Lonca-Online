import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Banner, Button, Card, ErrorState, Loading, Screen, SectionTitle, Text, TextField } from "@/components/ui";
import { useAuth } from "@/features/auth/session";
import { clearNotifications } from "@/features/notifications/sync";
import { checkForUpdate } from "@/features/updates/check";
import { rpc, unwrap } from "@/lib/api";
import { APP_VERSION } from "@/lib/config";
import { confirm } from "@/lib/dialogs";
import { supabase } from "@/lib/supabase";
import { space } from "@/lib/theme";
import { useSubmit } from "@/lib/use-form";
import { useQuery } from "@/lib/use-query";

export default function ProfileScreen() {
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const q = useQuery(
    async () => unwrap(await supabase.from("profiles").select("display_name").eq("id", userId).single()),
    [userId],
  );
  if (q.loading) return <Loading />;
  if (!q.data) return <ErrorState message={q.error ?? ""} onRetry={q.reload} />;
  return <ProfileForm initialName={q.data.display_name} email={session?.user.email ?? ""} />;
}

async function signOut() {
  await clearNotifications();
  await supabase.auth.signOut();
}

function ProfileForm({ initialName, email }: { initialName: string; email: string }) {
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<string | null>(null);
  const form = useSubmit(["displayName"]);
  const del = useSubmit();

  async function save() {
    setSaved(false);
    const res = await form.submit(() => rpc("update_profile", { p_display_name: name }));
    if (res !== undefined) setSaved(true);
  }

  async function checkUpdate() {
    setUpdateInfo("Kontrol ediliyor…");
    const u = await checkForUpdate(true);
    setUpdateInfo(u ? `Yeni sürüm var: ${u.version}. Ana ekrandan indirebilirsin.` : "Güncelsin.");
  }

  async function deleteAccount() {
    const ok = await confirm(
      "Hesabını sil",
      "Giriş hesabın kalıcı olarak silinir. Tek başına olduğun loncalar silinir; diğer loncalarda karakterlerin lider silene kadar hesapsız üye olarak kalır. Bu işlem geri alınamaz.",
      "Hesabımı sil",
    );
    if (!ok) return;
    const res = await del.submit(() => rpc("delete_my_account", {}));
    if (res === undefined) return;
    await clearNotifications();
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/");
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Banner message={form.formError} />
        <Banner message={saved ? "Kaydedildi." : null} tone="success" />
        <TextField label="Kullanıcı adı" value={name} onChangeText={setName} error={form.fieldError("displayName")} maxLength={32} />
        <Text variant="small">E-posta: {email}</Text>
        <Button title="Kaydet" onPress={save} loading={form.pending} />
      </Card>

      <Button title="Bildirim ayarları" variant="secondary" onPress={() => router.push("/bildirimler")} />

      <Card style={{ gap: space.sm }}>
        <Text variant="muted">Lonca Online {APP_VERSION}</Text>
        {updateInfo ? <Text variant="small">{updateInfo}</Text> : null}
        <Button title="Güncellemeleri denetle" size="sm" variant="secondary" onPress={checkUpdate} />
      </Card>

      <Button title="Çıkış yap" variant="secondary" onPress={signOut} />

      <View style={{ gap: space.sm, marginTop: space.lg }}>
        <SectionTitle>Tehlikeli bölge</SectionTitle>
        <Banner message={del.formError} />
        <Button title="Hesabımı sil" variant="danger" onPress={deleteAccount} loading={del.pending} />
      </View>
    </Screen>
  );
}
