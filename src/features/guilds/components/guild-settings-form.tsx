"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { formKey, initialActionState, type ActionState } from "@/lib/action";

export function GuildSettingsForm({
  action,
  defaults: initialDefaults,
  timezones,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  defaults: { name: string; serverName: string | null; description: string | null; timezone: string };
  timezones: string[];
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const fid = useFieldIds();
  const fe = state.fieldErrors ?? {};
  const defaults = { ...initialDefaults, ...state.values };
  const zones = timezones.includes(defaults.timezone) ? timezones : [defaults.timezone, ...timezones];
  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-4">
      <Field label="Lonca adı" htmlFor={fid("name")} error={fe.name}>
        <Input id={fid("name")} name="name" required minLength={3} maxLength={48} defaultValue={defaults.name} />
      </Field>
      <Field label="Sunucu" htmlFor={fid("serverName")} error={fe.serverName}>
        <Input id={fid("serverName")} name="serverName" maxLength={32} defaultValue={defaults.serverName ?? ""} />
      </Field>
      <Field label="Saat dilimi" htmlFor={fid("timezone")} error={fe.timezone} hint="Etkinlik saatleri bu dilime göre girilir ve gösterilir.">
        <Select id={fid("timezone")} name="timezone" defaultValue={defaults.timezone}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Açıklama" htmlFor={fid("description")} error={fe.description}>
        <Textarea id={fid("description")} name="description" maxLength={500} defaultValue={defaults.description ?? ""} />
      </Field>
      <FormMessage>{state.error}</FormMessage>
      <FormMessage tone="success">{state.ok ? state.message : null}</FormMessage>
      <Button type="submit" disabled={pending}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </form>
  );
}
