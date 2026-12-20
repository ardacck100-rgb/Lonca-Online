import { useState } from "react";
import { Banner, Button, Card, ErrorState, Loading, Screen, Text, TextField } from "@/components/ui";
import { useAuth } from "@/features/auth/session";
import { rpc, unwrap } from "@/lib/api";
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

function ProfileForm({ initialName, email }: { initialName: string; email: string }) {
  const [name, setName] = useState(initialName);
  const [saved, setSaved] = useState(false);
  const form = useSubmit(["displayName"]);

  async function save() {
    setSaved(false);
    const res = await form.submit(() => rpc("update_profile", { p_display_name: name }));
    if (res !== undefined) setSaved(true);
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
      <Button title="Çıkış yap" variant="danger" onPress={() => supabase.auth.signOut()} />
    </Screen>
  );
}
