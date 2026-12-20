"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

/** Geri alınamaz işlemler için onay isteyen submit butonu. */
export function ConfirmButton({ confirm, children, ...props }: ComponentProps<typeof Button> & { confirm: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending || props.disabled}
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
      {...props}
    >
      {pending ? "İşleniyor…" : children}
    </Button>
  );
}
