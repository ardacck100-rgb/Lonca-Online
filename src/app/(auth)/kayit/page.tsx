import type { Metadata } from "next";
import { AuthPage } from "@/features/auth/components/auth-page";

export const metadata: Metadata = { title: "Kayıt ol" };

export default function RegisterPage({ searchParams }: PageProps<"/kayit">) {
  return <AuthPage mode="register" searchParams={searchParams} />;
}
