import { unwrap } from "@/lib/api";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

export type EventOverview = Database["public"]["Views"]["event_overview"]["Row"];
export type Attendance = Database["public"]["Tables"]["event_attendances"]["Row"];

/** Yaklaşan: bitmemiş (bitiş yoksa başlangıçtan 3 saat sonrasına kadar) etkinlikler. */
export async function listEvents(guildId: string, view: "upcoming" | "past", limit = 50): Promise<EventOverview[]> {
  const cutoff = new Date(Date.now() - 3 * 3_600_000).toISOString();
  const now = new Date().toISOString();
  let q = supabase.from("event_overview").select("*").eq("guild_id", guildId);
  q =
    view === "upcoming"
      ? q.or(`ends_at.gt.${now},and(ends_at.is.null,starts_at.gt.${cutoff})`).order("starts_at", { ascending: true })
      : q.or(`ends_at.lte.${now},and(ends_at.is.null,starts_at.lte.${cutoff})`).order("starts_at", { ascending: false });
  return unwrap(await q.limit(limit));
}

export async function getEvent(eventId: string) {
  return unwrap(await supabase.from("event_overview").select("*").eq("id", eventId).maybeSingle());
}

export async function listAttendances(eventId: string): Promise<Attendance[]> {
  return unwrap(await supabase.from("event_attendances").select("*").eq("event_id", eventId));
}
