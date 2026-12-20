import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Banner, Button, Card, ErrorState, Loading, Screen, Text, TextField } from "@/components/ui";
import { authErrorMessage } from "@/features/auth/errors";
import { supabase } from "@/lib/supabase";
import { space } from "@/lib/theme";

/**
 * lonca://sifre-yenile?code=... — şifre sıfırlama e-postasındaki bağlantı (web/sifre sayfası üzerinden)
 * buraya gelir. Kod oturuma çevrilir, ardından yeni şifre belirlenir.
 */
export default function ResetPasswordScreen() {
  const { code, error_description } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [state, setState] = useState<"checking" | "ready" | "failed">(code ? "checking" : "failed");
  const [failure, setFailure] = useState<string>(
    error_description ? `Bağlantı geçersiz: ${error_description}` : "Bağlantı geçersiz ya da eksik.",
  );

  useEffect(() => {
    if (!code) return;
    let alive = true;
    void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
      if (!alive) return;
      if (error) {
        setFailure(authErrorMessage(error));
        setState("failed");
      } else setState("ready");
    });
    return () => {
      alive = false;
    };
  }, [code]);

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: "Yeni şifre" }} />
      {state === "checking" ? (
        <Loading />
      ) : state === "failed" ? (
        <ErrorState message={failure} onRetry={() => router.replace("/sifremi-unuttum")} />
      ) : (
        <NewPasswordForm />
      )}
    </>
  );
}

function NewPasswordForm() {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<{ password?: string; repeat?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    const e: typeof errors = {};
    if (password.length < 8) e.password = "Şifre en az 8 karakter olmalı";
    if (repeat !== password) e.repeat = "Şifreler aynı değil";
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;
    setPending(true);
    const { error } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (error) return setFormError(authErrorMessage(error));
    router.replace("/");
  }

  return (
    <Screen>
      <Card style={{ gap: space.lg }}>
        <Text variant="muted">Hesabın için yeni bir şifre belirle.</Text>
        <Banner message={formError} />
        <TextField
          label="Yeni şifre"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoComplete="new-password"
        />
        <TextField
          label="Yeni şifre (tekrar)"
          value={repeat}
          onChangeText={setRepeat}
          error={errors.repeat}
          secureTextEntry
          autoComplete="new-password"
          onSubmitEditing={submit}
        />
        <Button title="Şifreyi kaydet" onPress={submit} loading={pending} />
      </Card>
    </Screen>
  );
}
