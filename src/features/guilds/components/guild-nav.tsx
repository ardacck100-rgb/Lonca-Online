"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function GuildNav({ slug, showSettings }: { slug: string; showSettings: boolean }) {
  const pathname = usePathname();
  const base = `/lonca/${slug}`;
  const items = [
    { href: base, label: "Özet", exact: true },
    { href: `${base}/uyeler`, label: "Üyeler" },
    { href: `${base}/etkinlikler`, label: "Takvim" },
    ...(showSettings ? [{ href: `${base}/ayarlar`, label: "Ayarlar" }] : []),
  ];
  return (
    <nav aria-label="Lonca menüsü" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max gap-1 border-b border-border">
        {items.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-11 items-center border-b-2 px-3 text-sm font-medium transition",
                  active ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg",
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
