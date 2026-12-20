/**
 * Lonca yetki kuralları — tek kaynak. Saf fonksiyonlar; UI bunlarla buton gizler,
 * Server Action'lar aynı fonksiyonlarla asıl kontrolü yapar.
 */
export const GUILD_ROLES = ["leader", "officer", "member"] as const;
export type GuildRole = (typeof GUILD_ROLES)[number];

export const ROLE_LABELS: Record<GuildRole, string> = {
  leader: "Lider",
  officer: "Yardımcı",
  member: "Üye",
};

const RANK: Record<GuildRole, number> = { leader: 3, officer: 2, member: 1 };

export type GuildAction =
  | "guild.update"
  | "invite.manage"
  | "event.manage"
  | "member.viewInvites";

const MATRIX: Record<GuildAction, readonly GuildRole[]> = {
  "guild.update": ["leader"],
  "invite.manage": ["leader", "officer"],
  "event.manage": ["leader", "officer"],
  "member.viewInvites": ["leader", "officer"],
};

export function can(role: GuildRole, action: GuildAction): boolean {
  return MATRIX[action].includes(role);
}

/** Davetle verilebilecek roller: lider yardımcı da davet edebilir, yardımcı sadece üye. */
export function invitableRoles(actor: GuildRole): GuildRole[] {
  if (actor === "leader") return ["officer", "member"];
  if (actor === "officer") return ["member"];
  return [];
}

/** Rol değiştirme: yalnız lider, kendisi dışındakileri, lider olmayan bir role atar. */
export function canChangeRole(actor: GuildRole, target: GuildRole, next: GuildRole, isSelf: boolean): boolean {
  return actor === "leader" && !isSelf && target !== "leader" && next !== "leader";
}

/**
 * Üyeyi çıkarma: kendinden düşük rütbeyi çıkarabilirsin. Kendin ayrılabilirsin,
 * ama lider önce liderliği devretmeli.
 */
export function canRemoveMember(actor: GuildRole, target: GuildRole, isSelf: boolean): boolean {
  if (isSelf) return actor !== "leader";
  return RANK[actor] > RANK[target] && actor !== "member";
}

/** Karakter düzenleme: kendi karakterin her zaman; yönetim kendinden düşük rütbeleri. */
export function canEditCharacter(actor: GuildRole, owner: GuildRole, isOwn: boolean): boolean {
  return isOwn || RANK[actor] > RANK[owner];
}

export function canTransferLeadership(actor: GuildRole, isSelf: boolean): boolean {
  return actor === "leader" && !isSelf;
}
