/**
 * Gerçek Supabase API'sine (yerel `supabase start`) karşı test yardımcıları.
 * Testler uygulamanın kullandığı yoldan gider: supabase-js → Auth + PostgREST → RLS + RPC.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

export const SUPABASE_URL = process.env.TEST_SUPABASE_URL;
export const SUPABASE_KEY = process.env.TEST_SUPABASE_KEY ?? "";

export function anonClient(): SupabaseClient {
  return createClient(SUPABASE_URL!, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type TestUser = { client: SupabaseClient; id: string; email: string };

export async function signUp(displayName: string): Promise<TestUser> {
  const client = anonClient();
  const email = `${displayName.toLowerCase().replace(/[^a-z0-9]/g, "")}-${randomUUID().slice(0, 8)}@test.local`;
  const { data, error } = await client.auth.signUp({
    email,
    password: "parola-123456",
    options: { data: { display_name: displayName } },
  });
  if (error || !data.user || !data.session) throw error ?? new Error("oturum açılamadı");
  return { client, id: data.user.id, email };
}

/** RPC çağırır; hata varsa fırlatır. */
export async function rpc<T = unknown>(user: TestUser, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await user.client.rpc(fn, args);
  if (error) throw Object.assign(new Error(error.message), { hint: error.hint, code: error.code });
  return data as T;
}

/** RPC'nin kullanıcıya dönük bir hata ile reddedildiğini doğrular; hatayı döndürür. */
export async function rpcError(user: TestUser, fn: string, args: Record<string, unknown> = {}) {
  const { error } = await user.client.rpc(fn, args);
  if (!error) throw new Error(`${fn} başarılı oldu, hata bekleniyordu`);
  return error;
}

export async function templateClasses(user: TestUser, gameKey: string) {
  const { data, error } = await user.client
    .from("game_templates")
    .select("id, key, min_level, max_level, game_classes(id, key, name)")
    .eq("key", gameKey)
    .single();
  if (error) throw error;
  const byKey = Object.fromEntries(data.game_classes.map((c: { key: string; id: string }) => [c.key, c.id]));
  return { template: data, classId: (key: string) => byKey[key] as string };
}

export async function myMemberId(user: TestUser, guildId: string): Promise<string> {
  const { data, error } = await user.client
    .from("guild_members")
    .select("id")
    .eq("guild_id", guildId)
    .eq("user_id", user.id)
    .single();
  if (error) throw error;
  return data.id;
}
