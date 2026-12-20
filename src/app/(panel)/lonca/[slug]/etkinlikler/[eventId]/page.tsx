import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Skeleton } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { deleteEventAction, setAttendanceAction, setEventStatusAction } from "@/features/events/actions";
import { Rsvp } from "@/features/events/components/rsvp";
import { ATTENDANCE, ATTENDANCE_LABELS, EVENT_TYPE_LABELS, EVENT_TYPE_TONES } from "@/features/events/labels";
import { getEvent, listAttendees } from "@/features/events/queries";
import { getGuildContext } from "@/features/guilds/access";
import { can } from "@/features/guilds/permissions";
import { ArchetypeSummary } from "@/features/members/components/archetype-summary";
import { listCharacters } from "@/features/members/queries";
import { formatDateTime, formatRelative, formatTime } from "@/lib/datetime";
import { isUuid } from "@/lib/ids";

export const metadata: Metadata = { title: "Etkinlik" };

export default function EventPage({ params }: PageProps<"/lonca/[slug]/etkinlikler/[eventId]">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton className="h-[28rem]" />}>
        <EventDetail params={params} />
      </Suspense>
    </div>
  );
}

async function EventDetail({ params }: { params: Promise<{ slug: string; eventId: string }> }) {
  const { slug, eventId } = await params;
  if (!isUuid(eventId)) notFound();
  const ctx = await getGuildContext(slug);
  const found = await getEvent(ctx.guild.id, eventId);
  if (!found) notFound();
  const { event, createdByName } = found;
  const [attendees, myCharacters] = await Promise.all([
    listAttendees(ctx.guild.id, eventId),
    listCharacters(ctx.guild.id, ctx.membership.id),
  ]);
  const tz = ctx.guild.timezone;
  const mine = attendees.find((a) => a.memberId === ctx.membership.id);
  const going = attendees.filter((a) => a.status === "going");
  const cancelled = event.status === "cancelled";
  const manage = can(ctx.membership.role, "event.manage");

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/lonca/${slug}/etkinlikler`} className="text-sm text-muted hover:text-fg">
        ← Takvim
      </Link>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={EVENT_TYPE_TONES[event.type]}>{EVENT_TYPE_LABELS[event.type]}</Badge>
          {cancelled ? <Badge tone="red">İptal edildi</Badge> : null}
        </div>
        <div>
          <h2 className={`text-xl font-bold ${cancelled ? "line-through text-muted" : ""}`}>{event.title}</h2>
          <p className="mt-1 text-sm">
            <span className="capitalize">{formatDateTime(event.startsAt, tz)}</span>
            {event.endsAt ? ` – ${formatTime(event.endsAt, tz)}` : ""}{" "}
            <span className="text-muted">({formatRelative(event.startsAt)})</span>
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-muted">Yer</dt>
            <dd>{event.location ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Min. level</dt>
            <dd>{event.minLevel ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted">Kontenjan</dt>
            <dd>
              {going.length}
              {event.capacity ? ` / ${event.capacity}` : ""}
            </dd>
          </div>
        </dl>
        {event.description ? <p className="whitespace-pre-line text-sm text-fg/90">{event.description}</p> : null}
        {!cancelled ? (
          <Rsvp
            action={setAttendanceAction.bind(null, slug, eventId)}
            current={mine?.status ?? null}
            characters={myCharacters.map((c) => ({ id: c.id, label: `${c.name} · ${c.className} · Lv ${c.level}` }))}
            selectedCharacterId={mine?.characterId}
          />
        ) : null}
        {createdByName ? <p className="text-xs text-muted">Oluşturan: {createdByName}</p> : null}
      </Card>

      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">Katılanların dağılımı</h3>
        <ArchetypeSummary items={going} />
      </section>

      <Card>
        {ATTENDANCE.map((status) => {
          const list = attendees.filter((a) => a.status === status);
          return (
            <section key={status} className="border-b border-border last:border-0">
              <h3 className="flex items-center justify-between px-5 py-3 text-sm font-semibold">
                {ATTENDANCE_LABELS[status]} <span className="text-muted">{list.length}</span>
              </h3>
              {list.length ? (
                <ul className="divide-y divide-border/60 pb-2">
                  {list.map((a) => (
                    <li key={a.memberId} className="flex items-center justify-between gap-3 px-5 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{a.characterName ?? a.userName}</span>
                        {a.note ? <span className="block truncate text-xs text-muted">“{a.note}”</span> : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {a.className ? <Badge tone={a.classColor ?? undefined}>{a.className}</Badge> : null}
                        {a.level ? <span className="whitespace-nowrap text-right text-muted tabular-nums">Lv {a.level}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
      </Card>

      {manage ? (
        <Card className="flex flex-wrap gap-2 p-4">
          <ButtonLink href={`/lonca/${slug}/etkinlikler/${eventId}/duzenle`} variant="secondary" size="sm">
            Düzenle
          </ButtonLink>
          <form action={setEventStatusAction.bind(null, slug, eventId, cancelled ? "scheduled" : "cancelled")}>
            <Button type="submit" variant="secondary" size="sm">
              {cancelled ? "İptali geri al" : "İptal et"}
            </Button>
          </form>
          <form action={deleteEventAction.bind(null, slug, eventId)}>
            <ConfirmButton variant="danger" size="sm" confirm="Etkinlik ve tüm katılım kayıtları silinecek. Emin misin?">
              Sil
            </ConfirmButton>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
