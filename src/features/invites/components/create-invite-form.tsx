"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { useFieldIds } from "@/components/ui/use-field-ids";
import { Field, FormMessage, Select } from "@/components/ui/form";
import { ROLE_LABELS, type GuildRole } from "@/features/guilds/permissions";
import { formKey, initialActionState, type ActionState } from "@/lib/action";

export function CreateInviteForm({
  action,
  roles,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  roles: GuildRole[];
}) {
  const fid = useFieldIds();
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const fe = state.fieldErrors ?? {};
  const v = state.values;
  return (
    <form key={formKey(state)} action={formAction} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Rol" htmlFor={fid("role")} error={fe.role}>
          <Select id={fid("role")} name="role" defaultValue={v?.role ?? "member"}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Kullanım hakkı" htmlFor={fid("maxUses")} error={fe.maxUses}>
          <Select id={fid("maxUses")} name="maxUses" defaultValue={v?.maxUses ?? ""}>
            <option value="">Sınırsız</option>
            <option value="1">1 kişi</option>
            <option value="5">5 kişi</option>
            <option value="10">10 kişi</option>
            <option value="25">25 kişi</option>
          </Select>
        </Field>
        <Field label="Geçerlilik" htmlFor={fid("expiresInHours")} error={fe.expiresInHours}>
          <Select id={fid("expiresInHours")} name="expiresInHours" defaultValue={v?.expiresInHours ?? "168"}>
            <option value="24">1 gün</option>
            <option value="168">7 gün</option>
            <option value="720">30 gün</option>
            <option value="">Süresiz</option>
          </Select>
        </Field>
      </div>
      <FormMessage>{state.error}</FormMessage>
      <FormMessage tone="success">{state.ok ? state.message : null}</FormMessage>
      <Button type="submit" disabled={pending}>
        {pending ? "Oluşturuluyor…" : "Davet linki oluştur"}
      </Button>
    </form>
  );
}
