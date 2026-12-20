"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { ROLE_LABELS, type GuildRole } from "@/features/guilds/permissions";
import { cn } from "@/lib/cn";

export type MemberListItem = {
  memberId: string;
  role: GuildRole;
  userName: string;
  characterName: string | null;
  level: number | null;
  classId: string | null;
  className: string | null;
  classColor: string | null;
  characterCount: number;
  isMe: boolean;
};

export function MemberList({ slug, members, classes }: { slug: string; members: MemberListItem[]; classes: { id: string; name: string }[] }) {
  const [query, setQuery] = useState("");
  const [classId, setClassId] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr");
    return members.filter(
      (m) =>
        (!classId || m.classId === classId) &&
        (!q || `${m.characterName ?? ""} ${m.userName}`.toLocaleLowerCase("tr").includes(q)),
    );
  }, [members, query, classId]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Input type="search" placeholder="İsim ara…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Üye ara" />
        <Select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Sınıfa göre filtrele" className="w-36 sm:w-44">
          <option value="">Tüm sınıflar</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[1fr_9rem_4rem_6rem] gap-3 border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted sm:grid">
          <span>Karakter</span>
          <span>Sınıf</span>
          <span className="text-right">Level</span>
          <span className="text-right">Rol</span>
        </div>
        <ul className="divide-y divide-border">
          {filtered.map((m) => (
            <li key={m.memberId}>
              <Link
                href={`/lonca/${slug}/uyeler/${m.memberId}`}
                className={cn(
                  "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 transition hover:bg-surface-2",
                  "sm:grid-cols-[1fr_9rem_4rem_6rem]",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {m.characterName ?? <span className="text-muted italic">Karakter girilmedi</span>}
                    {m.characterCount > 1 ? (
                      <span className="ml-2 text-xs text-muted" title="Alt karakter sayısı">
                        +{m.characterCount - 1} alt
                      </span>
                    ) : null}
                    {m.isMe ? <span className="ml-2 text-xs text-accent">(sen)</span> : null}
                  </span>
                  <span className="block truncate text-xs text-muted">{m.userName}</span>
                </span>
                <span className="justify-self-end sm:justify-self-start">
                  {m.className ? <Badge tone={m.classColor ?? undefined}>{m.className}</Badge> : <span className="text-muted">—</span>}
                </span>
                <span className="text-sm text-muted sm:text-right sm:text-fg">
                  <span className="sm:hidden">Lv. </span>
                  {m.level ?? "—"}
                </span>
                <span className="justify-self-end">
                  <Badge tone={m.role === "leader" ? "accent" : m.role === "officer" ? "sky" : "slate"}>{ROLE_LABELS[m.role]}</Badge>
                </span>
              </Link>
            </li>
          ))}
          {filtered.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted">Eşleşen üye yok.</li> : null}
        </ul>
      </Card>
    </div>
  );
}
