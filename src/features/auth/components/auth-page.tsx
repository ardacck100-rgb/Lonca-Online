import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/card";
import { isDiscordEnabled } from "@/lib/env";
import { safeRedirectPath } from "@/lib/redirect";
import { getCurrentUser } from "../session";
import { AuthForm } from "./auth-form";

type Props = { mode: "login" | "register"; searchParams: Promise<{ next?: string | string[] }> };

/** Giriş ve kayıt sayfalarının ortak gövdesi: başlık kabukta, form istek anında akar. */
export function AuthPage({ mode, searchParams }: Props) {
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">{mode === "login" ? "Tekrar hoş geldin" : "Hesap oluştur"}</h1>
      <p className="mb-6 text-sm text-muted">
        {mode === "login" ? "Loncana dönmek için giriş yap." : "Loncanı kurmak ya da bir loncaya katılmak için kayıt ol."}
      </p>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <AuthFormGate mode={mode} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AuthFormGate({ mode, searchParams }: Props) {
  const { next: rawNext } = await searchParams;
  const next = safeRedirectPath(Array.isArray(rawNext) ? rawNext[0] : rawNext);
  if (await getCurrentUser()) redirect(next);
  return <AuthForm mode={mode} next={next} discordEnabled={isDiscordEnabled()} />;
}
