/** Koyu tema, altın vurgu. Tüm renkler buradan; bileşenler sabit renk yazmaz. */
export const colors = {
  bg: "#0b0d12",
  surface: "#131720",
  surface2: "#1a1f2b",
  border: "#262d3b",
  muted: "#8b93a7",
  fg: "#e6e9f0",
  accent: "#f0b43c",
  accentFg: "#1a1203",
  danger: "#f26d6d",
  success: "#4fc78a",
  warning: "#e8b04a",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Sınıf rozetleri için şablonlardaki renk adları (Tailwind paleti adlarıyla uyumlu). */
const TONES: Record<string, string> = {
  red: "#f87171",
  orange: "#fb923c",
  amber: "#fbbf24",
  yellow: "#facc15",
  lime: "#a3e635",
  green: "#4ade80",
  emerald: "#34d399",
  teal: "#2dd4bf",
  cyan: "#22d3ee",
  sky: "#38bdf8",
  blue: "#60a5fa",
  indigo: "#818cf8",
  violet: "#a78bfa",
  purple: "#c084fc",
  fuchsia: "#e879f9",
  pink: "#f472b6",
  rose: "#fb7185",
  slate: "#94a3b8",
};

export function tone(name: string | null | undefined): string {
  return TONES[name ?? ""] ?? TONES.slate!;
}
