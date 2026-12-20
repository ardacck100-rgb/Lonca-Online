"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { authClient } from "@/lib/auth-client";

export function UserMenu({ name }: { name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-sm hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="grid size-7 place-items-center rounded-full bg-surface-2 text-xs font-bold uppercase">
          {name.slice(0, 1)}
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{name}</span>
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border border-border bg-surface p-1 shadow-xl">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await authClient.signOut();
              router.replace("/giris");
              router.refresh();
            })
          }
          className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-surface-2"
        >
          {pending ? "Çıkış yapılıyor…" : "Çıkış yap"}
        </button>
      </div>
    </details>
  );
}
