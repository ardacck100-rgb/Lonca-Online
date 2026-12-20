import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Banner, Button, Card, Screen, Text, TextField } from "@/components/ui";
import { requestPasswordReset } from "@/features/auth/password-reset";
import { space } from "@/lib/theme";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit() {
    setError(null);
    if (!EMAIL.test(email.trim())) return setFieldError("Geçerli bir e-posta adresi gir");
    setFieldError(undefined);
    setPending(true);
    const res = await requestPasswordReset(email.trim());
    setPending(false);
    if (res.error) setError(res.error);
    else setSent(true);
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Text variant="muted">
          Hesabının e-posta adresini yaz. Şifreni yenileyeceğin bir bağlantı göndereceğiz; bağlantıyı bu
          telefonda aç.
        </Text>
        <Banner message={error} />
        <Banner
          message={sent ? "Bağlantı gönderildi. Gelen kutunu (ve gereksiz klasörünü) kontrol et." : null}
          tone="success"
        />
        <TextField
          label="E-posta"
          value={email}
          onChangeText={setEmail}
          error={fieldError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          inputMode="email"
          onSubmitEditing={submit}
        />
        <Button title={sent ? "Yeniden gönder" : "Bağlantı gönder"} onPress={submit} loading={pending} />
      </Card>
    </Screen>
  );
}
