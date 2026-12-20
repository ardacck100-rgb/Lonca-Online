import { router } from "expo-router";
import { useState } from "react";
import { Button, EmptyState, ErrorState, Loading, Screen, Segmented } from "@/components/ui";
import { Agenda } from "@/features/events/components";
import { listEvents } from "@/features/events/queries";
import { useGuild } from "@/features/guilds/guild-context";
import { useQuery } from "@/lib/use-query";

export default function CalendarScreen() {
  const { guild, can } = useGuild();
  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const q = useQuery(() => listEvents(guild.id, view), [guild.id, view]);

  return (
    <Screen refreshing={q.refreshing} onRefresh={q.refresh}>
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: "upcoming", label: "Yaklaşan" },
          { value: "past", label: "Geçmiş" },
        ]}
      />
      {can("event.manage") ? (
        <Button title="Etkinlik oluştur" onPress={() => router.push({ pathname: "/lonca/[id]/etkinlik/form", params: { id: guild.id } })} />
      ) : null}
      {q.loading ? (
        <Loading />
      ) : !q.data ? (
        <ErrorState message={q.error ?? ""} onRetry={q.reload} />
      ) : q.data.length ? (
        <Agenda
          events={q.data}
          onOpen={(eventId) => router.push({ pathname: "/lonca/[id]/etkinlik/[eventId]", params: { id: guild.id, eventId } })}
        />
      ) : (
        <EmptyState
          title={view === "upcoming" ? "Yaklaşan etkinlik yok" : "Geçmiş etkinlik yok"}
          body={view === "upcoming" && !can("event.manage") ? "Lider ya da yardımcı etkinlik oluşturunca burada görünür." : undefined}
        />
      )}
    </Screen>
  );
}
