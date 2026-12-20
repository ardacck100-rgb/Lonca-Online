"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "../errors";

type Mode = "login" | "register";

export function AuthForm({ mode, next, discordEnabled }: { mode: Mode; next: string; discordEnabled: boolean }) {
  const fid = useFieldIds();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const result =
      mode === "login"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(form.get("name") ?? "").trim() });
    if (result.error) {
      setError(authErrorMessage(result.error));
      setPending(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function onDiscord() {
    setPending(true);
    const { error } = await authClient.signIn.social({ provider: "discord", callbackURL: next });
    if (error) {
      setError(authErrorMessage(error));
      setPending(false);
    }
  }

  const otherHref = `${mode === "login" ? "/kayit" : "/giris"}?next=${encodeURIComponent(next)}`;

  return (
    <div className="flex flex-col gap-5">
      {discordEnabled ? (
        <>
          <Button type="button" variant="secondary" onClick={onDiscord} disabled={pending} className="bg-[#5865F2]/15 border-[#5865F2]/40">
            <DiscordIcon /> Discord ile {mode === "login" ? "giriş yap" : "kayıt ol"}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-border" /> veya e-posta ile <span className="h-px flex-1 bg-border" />
          </div>
        </>
      ) : null}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {mode === "register" ? (
          <Field label="Kullanıcı adı" htmlFor={fid("name")} hint="Panelde görünecek ad. Oyun içi ismini lonca içinde ayrıca gireceksin.">
            <Input id={fid("name")} name="name" required minLength={2} maxLength={32} autoComplete="nickname" />
          </Field>
        ) : null}
        <Field label="E-posta" htmlFor={fid("email")}>
          <Input id={fid("email")} name="email" type="email" required autoComplete="email" inputMode="email" />
        </Field>
        <Field label="Şifre" htmlFor={fid("password")} hint={mode === "register" ? "En az 8 karakter." : undefined}>
          <Input
            id={fid("password")}
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </Field>
        <FormMessage>{error}</FormMessage>
        <Button type="submit" disabled={pending}>
          {pending ? "Lütfen bekleyin…" : mode === "login" ? "Giriş yap" : "Hesap oluştur"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted">
        {mode === "login" ? "Hesabın yok mu?" : "Zaten hesabın var mı?"}{" "}
        <Link href={otherHref} className="font-medium text-accent hover:underline">
          {mode === "login" ? "Kayıt ol" : "Giriş yap"}
        </Link>
      </p>
    </div>
  );
}

function DiscordIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor">
      <path d="M20.32 4.37A19.8 19.8 0 0 0 15.4 2.8a13.8 13.8 0 0 0-.63 1.3 18.4 18.4 0 0 0-5.53 0 13 13 0 0 0-.64-1.3 19.7 19.7 0 0 0-4.92 1.53C.54 9.04-.31 13.58.11 18.06a19.9 19.9 0 0 0 6.03 3.05c.49-.66.92-1.36 1.29-2.1a12.9 12.9 0 0 1-2.03-.98l.5-.38a14.2 14.2 0 0 0 12.2 0l.5.38c-.65.39-1.33.71-2.04.98.37.74.8 1.44 1.29 2.1a19.8 19.8 0 0 0 6.03-3.05c.5-5.18-.84-9.68-3.56-13.69ZM8.02 15.33c-1.18 0-2.16-1.09-2.16-2.42s.95-2.42 2.16-2.42 2.18 1.1 2.16 2.42c0 1.33-.95 2.42-2.16 2.42Zm7.96 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42 2.18 1.1 2.16 2.42c0 1.33-.95 2.42-2.16 2.42Z" />
    </svg>
  );
}
