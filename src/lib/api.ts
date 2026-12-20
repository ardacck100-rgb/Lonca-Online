/**
 * Veritabanı API'sine erişim. Yazmalar RPC'dir; veritabanı hatası Türkçe `message` ve
 * form alanı adını `hint` içinde döndürür (bkz. supabase/migrations/*_api.sql).
 */
import type { PostgrestError } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabase } from "./supabase";

export type ApiError = { message: string; field: string | null };

type Functions = Database["public"]["Functions"];
export type RpcName = keyof Functions;
type Args<F extends RpcName> = Functions[F]["Args"];
type Returns<F extends RpcName> = Functions[F]["Returns"];

const NETWORK = /fetch|network|timeout|load failed/i;

export function toApiError(error: Pick<PostgrestError, "message" | "code" | "hint"> | Error): ApiError {
  const code = "code" in error ? error.code : undefined;
  const hint = "hint" in error ? error.hint : undefined;
  if (code === "P0001") return { message: error.message, field: hint || null };
  if (NETWORK.test(error.message)) return { message: "Bağlantı kurulamadı. İnternetini kontrol et.", field: null };
  return { message: "Bir şeyler ters gitti. Tekrar dene.", field: null };
}

export type Result<T> = { data: T; error: null } | { data: null; error: ApiError };

export async function rpc<F extends RpcName>(fn: F, args: Args<F>): Promise<Result<Returns<F>>> {
  try {
    // Fonksiyon adı ve argümanlar Database tiplerinden; supabase-js aşırı yüklemesi bunu daraltamıyor.
    const { data, error } = await (supabase.rpc as (f: string, a: unknown) => ReturnType<typeof supabase.rpc>)(fn, args);
    if (error) return { data: null, error: toApiError(error) };
    return { data: data as Returns<F>, error: null };
  } catch (e) {
    return { data: null, error: toApiError(e as Error) };
  }
}

/** Okuma sorgusunun sonucunu açar; hata varsa kullanıcıya gösterilecek mesajla fırlatır. */
export function unwrap<T>(res: { data: T[] | null; error: PostgrestError | null }): T[];
export function unwrap<T>(res: { data: T; error: PostgrestError | null }): T;
export function unwrap<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw new Error(toApiError(res.error).message);
  return res.data;
}
