import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/components/auth-page";

export const metadata: Metadata = { title: "Giriş yap" };

export default function LoginPage({ searchParams }: PageProps<"/giris">) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}
