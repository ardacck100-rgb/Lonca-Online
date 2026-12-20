import { useState } from "react";
import type { ApiError, Result } from "./api";

/**
 * Form gönderim durumu: alan hataları veritabanının `hint`'inden gelir.
 * Hata olunca girilen değerler yerinde kalır (form state'i bileşende).
 */
export function useSubmit(fields?: readonly string[]) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  async function submit<T>(action: () => Promise<Result<T>>): Promise<T | undefined> {
    setPending(true);
    setError(null);
    try {
      const res = await action();
      if (res.error) {
        setError(res.error);
        return undefined;
      }
      return res.data;
    } finally {
      setPending(false);
    }
  }

  return {
    pending,
    submit,
    /** Belirli bir alanın hatası. */
    fieldError: (field: string) => (error?.field === field ? error.message : null),
    /** Formdaki hiçbir alana bağlı olmayan hata (fields verilmişse listede olmayan alanlar da). */
    formError:
      error && (!error.field || (fields && !fields.includes(error.field) && !error.field.startsWith("attr.")))
        ? error.message
        : null,
    clear: () => setError(null),
    setError,
  };
}
