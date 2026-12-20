"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Davet linkini panoya kopyalar; destekleniyorsa mobilde paylaşım menüsünü açar. */
export function CopyInviteLink({ path, guildName }: { path: string; guildName: string }) {
  const [copied, setCopied] = useState(false);
  async function onClick() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: `${guildName} loncasına davet`, url });
        return;
      } catch {
        /* kullanıcı paylaşımı iptal etti → kopyalamaya düş */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <Button type="button" size="sm" variant="secondary" onClick={onClick}>
      {copied ? "Kopyalandı ✓" : "Linki paylaş"}
    </Button>
  );
}
