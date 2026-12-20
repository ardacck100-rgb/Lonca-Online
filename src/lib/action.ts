import type { z } from "zod";

/** Form Server Action'larının ortak dönüş tipi (useActionState ile kullanılır). */
export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Hata durumunda gönderilen değerler; React form sıfırlamasında kullanıcı girdisi kaybolmasın. */
  values?: Record<string, string>;
};

export const initialActionState: ActionState = {};

export function submittedValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) if (typeof value === "string") values[key] = value;
  return values;
}

export function fieldErrorsFrom(error: z.ZodError, formData?: FormData): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    fieldErrors[key] ??= issue.message;
  }
  return { error: "Formu kontrol edin.", fieldErrors, values: formData ? submittedValues(formData) : undefined };
}

/** Postgres benzersizlik ihlali mi? (constraint adıyla daraltılabilir) */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = (err as { cause?: unknown })?.cause ?? err;
  const pg = e as { code?: string; constraint_name?: string };
  return pg?.code === "23505" && (!constraint || pg.constraint_name === constraint);
}

/**
 * React 19, action sonrası formu sıfırlar; `<select>` ve radio'lar ilk değerine döner.
 * Hata durumunda formu gönderilen değerlerle yeniden kurmak için `key` olarak kullanılır.
 */
export function formKey(state: ActionState): string {
  return state.values ? JSON.stringify(state.values) : "initial";
}
