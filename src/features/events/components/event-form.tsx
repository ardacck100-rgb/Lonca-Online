"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { formKey, initialActionState, type ActionState } from "@/lib/action";
import { EVENT_TYPE_LABELS, EVENT_TYPES } from "../labels";

export type EventFormDefaults = {
  title?: string;
  type?: string;
  startsAt?: string;
  durationMinutes?: string;
  location?: string | null;
  description?: string | null;
  minLevel?: number | string | null;
  capacity?: number | string | null;
};

const DURATIONS = [
  ["", "Belirtme"],
  ["30", "30 dk"],
  ["60", "1 saat"],
  ["90", "1,5 saat"],
  ["120", "2 saat"],
  ["180", "3 saat"],
  ["240", "4 saat"],
] as const;

export function EventForm({
  action,
  defaults: initialDefaults,
  timeZone,
  maxLevel,
  submitLabel,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaults?: EventFormDefaults;
  timeZone: string;
  maxLevel: number;
  submitLabel: string;
}) {
  const fid = useFieldIds();
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const fe = state.fieldErrors ?? {};
  // Hatalı gönderimde kullanıcının girdiği değerler korunur.
  const defaults: EventFormDefaults = { ...initialDefaults, ...(state.values as EventFormDefaults | undefined) };
  const durationDefault = DURATIONS.some(([v]) => v === defaults?.durationMinutes) ? defaults?.durationMinutes : "";

  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-4">
      <Field label="Başlık" htmlFor={fid("title")} error={fe.title}>
        <Input id={fid("title")} name="title" required minLength={3} maxLength={80} defaultValue={defaults?.title} placeholder="ör. Cuma CSW" aria-invalid={!!fe.title} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tür" htmlFor={fid("type")} error={fe.type}>
          <Select id={fid("type")} name="type" defaultValue={defaults?.type ?? "raid"}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Süre" htmlFor={fid("durationMinutes")} error={fe.durationMinutes}>
          <Select id={fid("durationMinutes")} name="durationMinutes" defaultValue={durationDefault}>
            {DURATIONS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Başlangıç" htmlFor={fid("startsAt")} error={fe.startsAt} hint={`Saat dilimi: ${timeZone}`}>
        <Input id={fid("startsAt")} name="startsAt" type="datetime-local" required defaultValue={defaults?.startsAt} aria-invalid={!!fe.startsAt} />
      </Field>
      <Field label="Yer" htmlFor={fid("location")} error={fe.location} hint="İsteğe bağlı, ör. Ronark Land, Kanal 2">
        <Input id={fid("location")} name="location" maxLength={80} defaultValue={defaults?.location ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Min. level" htmlFor={fid("minLevel")} error={fe.minLevel}>
          <Input id={fid("minLevel")} name="minLevel" type="number" inputMode="numeric" min={1} max={maxLevel} defaultValue={defaults?.minLevel ?? ""} aria-invalid={!!fe.minLevel} />
        </Field>
        <Field label="Kontenjan" htmlFor={fid("capacity")} error={fe.capacity}>
          <Input id={fid("capacity")} name="capacity" type="number" inputMode="numeric" min={1} max={500} defaultValue={defaults?.capacity ?? ""} aria-invalid={!!fe.capacity} />
        </Field>
      </div>
      <Field label="Açıklama" htmlFor={fid("description")} error={fe.description}>
        <Textarea id={fid("description")} name="description" maxLength={1000} defaultValue={defaults?.description ?? ""} />
      </Field>
      <FormMessage>{state.error}</FormMessage>
      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : submitLabel}
      </Button>
    </form>
  );
}
