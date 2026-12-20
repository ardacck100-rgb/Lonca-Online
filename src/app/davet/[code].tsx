import { router, useLocalSearchParams } from "expo-router";
import { Button, Card, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/session";
import { InvitePreview, parseInviteCode } from "@/features/invites/invite-preview";
import { space } from "@/lib/theme";

/** lonca://davet/<kod> bağlantısı buraya açılır. */
export default function InviteLinkScreen() {
  const { code: raw } = useLocalSearchParams<{ code: string }>();
  const code = parseInviteCode(raw ?? "");
  const { session } = useAuth();
  const next = `/davet/${code}`;

  return (
    <Screen>
      {session ? (
        <InvitePreview code={code} />
      ) : (
        <Card style={{ gap: space.md }}>
          <Text variant="heading">Loncaya katılmak için giriş yap</Text>
          <Text variant="muted">Hesabın yoksa birkaç saniyede oluşturabilirsin.</Text>
          <Button title="Kayıt ol" onPress={() => router.push({ pathname: "/kayit", params: { next } })} />
          <Button title="Giriş yap" variant="secondary" onPress={() => router.push({ pathname: "/giris", params: { next } })} />
        </Card>
      )}
    </Screen>
  );
}
