import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Şablonlardaki sınıf renkleri DB'de ad olarak tutulur ("red", "sky"…). Tailwind sınıfları
 * derleme anında taranabilsin diye tam sınıf adları burada açıkça yazılı.
 */
const tones: Record<string, string> = {
  slate: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  red: "bg-red-500/15 text-red-300 border-red-500/30",
  orange: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  green: "bg-green-500/15 text-green-300 border-green-500/30",
  emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  sky: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  accent: "bg-accent/15 text-accent border-accent/30",
};

export function Badge({ tone = "slate", children, className }: { tone?: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
        tones[tone] ?? tones.slate,
        className,
      )}
    >
      {children}
    </span>
  );
}
