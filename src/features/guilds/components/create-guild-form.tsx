"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/form";
import { formKey, initialActionState } from "@/lib/action";
import { cn } from "@/lib/cn";
import { createGuildAction } from "../actions";

type Template = { key: string; name: string; minLevel: number; maxLevel: number; partySize: number };

export function CreateGuildForm({ templates }: { templates: Template[] }) {
  const fid = useFieldIds();
  const [state, action, pending] = useActionState(createGuildAction, initialActionState);
  const fe = state.fieldErrors ?? {};
  const v = state.values;

  return (
    <form key={formKey(state)} action={action} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Oyun</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {templates.map((t, i) => (
            <label
              key={t.key}
              className={cn(
                "flex cursor-pointer flex-col gap-0.5 rounded-xl border border-border bg-bg p-3 transition",
                "has-[:checked]:border-accent has-[:checked]:bg-accent/10 hover:border-muted",
              )}
            >
              <input type="radio" name="gameTemplateKey" value={t.key} defaultChecked={v?.gameTemplateKey ? v.gameTemplateKey === t.key : i === 0} className="sr-only" />
              <span className="font-semibold">{t.name}</span>
              <span className="text-xs text-muted">
                Level {t.minLevel}–{t.maxLevel} · {t.partySize} kişilik party
              </span>
            </label>
          ))}
        </div>
        {fe.gameTemplateKey ? <p className="text-sm text-danger">{fe.gameTemplateKey}</p> : null}
        <p className="text-xs text-muted">Oyun seçimi sınıf listesini ve level aralığını belirler; sonradan değiştirilemez.</p>
      </fieldset>

      <Field label="Lonca adı" htmlFor={fid("name")} error={fe.name}>
        <Input id={fid("name")} name="name" defaultValue={v?.name} required minLength={3} maxLength={48} aria-invalid={!!fe.name} />
      </Field>
      <Field label="Sunucu" htmlFor={fid("serverName")} error={fe.serverName} hint="İsteğe bağlı, ör. Zero, Ares, Marmara.">
        <Input id={fid("serverName")} name="serverName" defaultValue={v?.serverName} maxLength={32} aria-invalid={!!fe.serverName} />
      </Field>
      <Field label="Açıklama" htmlFor={fid("description")} error={fe.description}>
        <Textarea id={fid("description")} name="description" defaultValue={v?.description} maxLength={500} aria-invalid={!!fe.description} />
      </Field>

      <FormMessage>{state.error && !state.fieldErrors ? state.error : null}</FormMessage>
      <Button type="submit" disabled={pending}>
        {pending ? "Oluşturuluyor…" : "Loncayı oluştur"}
      </Button>
    </form>
  );
}
