/**
 * Oturum için Veri Erişim Katmanı (DAL). Sunucu tarafında kullanıcıya ihtiyaç duyan her yer
 * buradan geçer; React `cache` ile istek başına tek okuma yapılır.
 */
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "@/lib/auth";

export type CurrentUser = { id: string; name: string; email: string; image: string | null };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email, image } = session.user;
  return { id, name, email, image: image ?? null };
});

export async function requireUser(next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `/giris?next=${encodeURIComponent(next)}` : "/giris");
  return user;
}
