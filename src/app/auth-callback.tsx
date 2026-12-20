import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ErrorState, Loading } from "@/components/ui";
import { completeOAuth } from "@/features/auth/discord";

/** lonca://auth-callback?code=... — Discord girişinin dönüşü (bkz. features/auth/discord.ts). */
export default function AuthCallback() {
  const { code, error_description } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(error_description ? `Giriş reddedildi: ${error_description}` : null);

  useEffect(() => {
    if (!code) {
      if (!error_description) router.replace("/");
      return;
    }
    void completeOAuth(code).then((r) => (r.error ? setError(r.error) : router.replace("/")));
  }, [code, error_description]);

  return error ? <ErrorState message={error} onRetry={() => router.replace("/")} /> : <Loading />;
}
