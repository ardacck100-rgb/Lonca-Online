export const EVENT_TYPES = ["raid", "pvp", "boss", "dungeon", "meeting", "other"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  raid: "Raid",
  pvp: "PvP / Savaş",
  boss: "Boss",
  dungeon: "Zindan",
  meeting: "Toplantı",
  other: "Diğer",
};

/** Rozet renkleri (theme.tone adları). */
export const EVENT_TYPE_TONES: Record<EventType, string> = {
  raid: "violet",
  pvp: "red",
  boss: "orange",
  dungeon: "emerald",
  meeting: "sky",
  other: "slate",
};

export const ATTENDANCE = ["going", "maybe", "declined"] as const;
export type AttendanceStatus = (typeof ATTENDANCE)[number];

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  going: "Katılıyorum",
  maybe: "Belki",
  declined: "Yokum",
};
