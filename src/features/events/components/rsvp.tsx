"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/ui/form";
import { initialActionState, type ActionState } from "@/lib/action";
import { cn } from "@/lib/cn";
import { ATTENDANCE, ATTENDANCE_LABELS, type AttendanceStatus } from "../labels";

const ACTIVE: Record<AttendanceStatus, string> = {
  going: "bg-success/20 border-success text-success",
  maybe: "bg-warning/20 border-warning text-warning",
  declined: "bg-danger/15 border-danger text-danger",
};

export function Rsvp({
  action,
  current,
  disabled,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  current: AttendanceStatus | null;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div role="group" aria-label="Katılım durumu" className="grid grid-cols-3 gap-2">
        {ATTENDANCE.map((s) => (
          <button
            key={s}
            type="submit"
            name="status"
            value={s}
            disabled={pending || disabled}
            aria-pressed={current === s}
            className={cn(
              "h-12 rounded-lg border text-sm font-semibold transition disabled:opacity-50",
              current === s ? ACTIVE[s] : "border-border bg-surface-2 text-fg hover:border-muted",
            )}
          >
            {ATTENDANCE_LABELS[s]}
          </button>
        ))}
      </div>
      <FormMessage>{state.error}</FormMessage>
    </form>
  );
}
