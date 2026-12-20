import { Link, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { Logo } from "@/components/brand/logo";
import { Banner, Button, Card, Row, Screen, Text, TextField } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { space } from "@/lib/theme";
import { signInWithDiscord, useDiscordEnabled } from "./discord";
import { authErrorMessage } from "./errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Girişten sonra gidilecek yol: sadece uygulama içi yollar kabul edilir. */
function safeNext(next: unknown): string | null {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const params = useLocalSearchParams<{ next?: string }>();
  const next = safeNext(params.next);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const discordEnabled = useDiscordEnabled();

  function done() {
    if (next) router.replace(next as never);
  }

  async function submit() {
    const e: Record<string, string> = {};
    if (mode === "register" && (displayName.trim().length < 2 || displayName.trim().length > 32)) {
      e.displayName = "Kullanıcı adı 2-32 karakter olmalı";
    }
    if (!EMAIL.test(email.trim())) e.email = "Geçerli bir e-posta adresi gir";
    if (password.length < (mode === "register" ? 8 : 1)) {
      e.password = mode === "register" ? "Şifre en az 8 karakter olmalı" : "Şifreni gir";
    }
    setErrors(e);
    setFormError(null);
    setInfo(null);
    if (Object.keys(e).length) return;

    setPending(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) return setFormError(authErrorMessage(error));
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() } },
        });
        if (error) return setFormError(authErrorMessage(error));
        if (!data.session) {
          return setInfo("Hesabın oluşturuldu. E-postana gelen bağlantıyla adresini onaylayıp giriş yap.");
        }
      }
      done();
    } finally {
      setPending(false);
    }
  }

  async function discord() {
    setFormError(null);
    const { error } = await signInWithDiscord();
    if (error) setFormError(error);
    else done();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Screen safeTop={mode === "login"} contentContainerStyle={{ justifyContent: "center", flexGrow: 1 }}>
        {mode === "login" ? (
          <View style={{ gap: space.sm, marginBottom: space.lg }}>
            <Logo />
            <Text variant="muted">MMORPG klanları için üye, sınıf ve etkinlik yönetimi.</Text>
          </View>
        ) : null}
        <Card style={{ gap: space.lg }}>
          <Text variant="heading">{mode === "login" ? "Giriş yap" : "Hesap oluştur"}</Text>
          <Banner message={formError} />
          <Banner message={info} tone="success" />
          {mode === "register" ? (
            <TextField
              label="Kullanıcı adı"
              value={displayName}
              onChangeText={setDisplayName}
              error={errors.displayName}
              autoCapitalize="none"
              hint="Lonca arkadaşların seni bu adla görür."
              maxLength={32}
            />
          ) : null}
          <TextField
            label="E-posta"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
          />
          <TextField
            label="Şifre"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            onSubmitEditing={submit}
          />
          <Button title={mode === "login" ? "Giriş yap" : "Kayıt ol"} onPress={submit} loading={pending} />
          {discordEnabled ? <Button title="Discord ile devam et" variant="secondary" onPress={discord} /> : null}
          {mode === "login" ? (
            <Link href={{ pathname: "/sifremi-unuttum", params: email.trim() ? { email: email.trim() } : {} }} style={{ alignSelf: "center", paddingVertical: 4 }}>
              <Text variant="muted">Şifremi unuttum</Text>
            </Link>
          ) : null}
        </Card>
        <Row style={{ justifyContent: "center", marginTop: space.md }}>
          <Text variant="muted">{mode === "login" ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}</Text>
          <Link
            href={{ pathname: mode === "login" ? "/kayit" : "/giris", params: next ? { next } : {} }}
            replace={mode === "register"}
            style={{ paddingVertical: 8 }}
          >
            <Text style={{ fontWeight: "700" }}>{mode === "login" ? "Kayıt ol" : "Giriş yap"}</Text>
          </Link>
        </Row>
      </Screen>
    </KeyboardAvoidingView>
  );
}
