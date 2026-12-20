import { ARCHETYPE_LABELS, ARCHETYPE_SHORT_LABELS, ARCHETYPES, type Archetype } from "@/features/games/define";

/** Loncanın (veya bir etkinliğin) arketip dağılımı — party dengesinin ön izlemesi. */
export function ArchetypeSummary({ items }: { items: { archetype: Archetype | null }[] }) {
  const counts = Object.fromEntries(ARCHETYPES.map((a) => [a, 0])) as Record<Archetype, number>;
  for (const i of items) if (i.archetype) counts[i.archetype]++;
  return (
    <dl className="grid grid-cols-5 gap-2">
      {ARCHETYPES.map((a) => (
        <div key={a} className="rounded-lg border border-border bg-surface px-2 py-2 text-center">
          <dt className="truncate text-[11px] text-muted" title={ARCHETYPE_LABELS[a]}>
            <span className="sm:hidden">{ARCHETYPE_SHORT_LABELS[a]}</span>
            <span className="hidden sm:inline">{ARCHETYPE_LABELS[a]}</span>
          </dt>
          <dd className="text-lg font-bold">{counts[a]}</dd>
        </div>
      ))}
    </dl>
  );
}
