"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Input, Select } from "@/components/ui/form";
import type { MemberFieldDefinition } from "@/features/games/member-fields";
import { formKey, initialActionState, type ActionState } from "@/lib/action";

type Props = {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  classes: { id: string; name: string }[];
  minLevel: number;
  maxLevel: number;
  memberFields: MemberFieldDefinition[];
  submitLabel?: string;
  defaults?: { name?: string | null; classId?: string | null; level?: number | null; attributes?: Record<string, string | number> | null };
};

export function CharacterForm({ action, classes, minLevel, maxLevel, memberFields, defaults, submitLabel = "Kaydet" }: Props) {
  const fid = useFieldIds();
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const fe = state.fieldErrors ?? {};
  const v = state.values;

  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-4">
      <Field label="Oyun içi isim" htmlFor={fid("name")} error={fe.name}>
        <Input id={fid("name")} name="name" required minLength={2} maxLength={24} defaultValue={v?.name ?? defaults?.name ?? ""} aria-invalid={!!fe.name} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sınıf" htmlFor={fid("classId")} error={fe.classId}>
          <Select id={fid("classId")} name="classId" required defaultValue={v?.classId ?? defaults?.classId ?? ""} aria-invalid={!!fe.classId}>
            <option value="" disabled>
              Seç…
            </option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Level" htmlFor={fid("level")} error={fe.level} hint={`${minLevel}–${maxLevel}`}>
          <Input
            id={fid("level")}
            name="level"
            type="number"
            inputMode="numeric"
            required
            min={minLevel}
            max={maxLevel}
            defaultValue={v?.level ?? defaults?.level ?? ""}
            aria-invalid={!!fe.level}
          />
        </Field>
      </div>

      {memberFields.map((f) => {
        const id = `attr.${f.key}`;
        const value = v?.[id] ?? defaults?.attributes?.[f.key];
        return (
          <Field key={f.key} label={f.label} htmlFor={fid(id)} error={fe[id]}>
            {f.type === "select" ? (
              <Select id={fid(id)} name={id} defaultValue={value === undefined ? "" : String(value)} required={f.required} aria-invalid={!!fe[id]}>
                <option value="">{f.required ? "Seç…" : "Belirtilmedi"}</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                id={fid(id)}
                name={id}
                type={f.type === "number" ? "number" : "text"}
                min={f.type === "number" ? f.min : undefined}
                max={f.type === "number" ? f.max : undefined}
                maxLength={f.type === "text" ? (f.maxLength ?? 64) : undefined}
                required={f.required}
                defaultValue={value ?? ""}
                aria-invalid={!!fe[id]}
              />
            )}
          </Field>
        );
      })}

      <FormMessage>{state.error}</FormMessage>
      <FormMessage tone="success">{state.ok ? state.message : null}</FormMessage>
      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : submitLabel}
      </Button>
    </form>
  );
}
