/** Davet geçerlilik kuralı — saf fonksiyon, DB'den bağımsız test edilir. */
export type InviteState = {
  revokedAt: Date | null;
  expiresAt: Date | null;
  maxUses: number | null;
  useCount: number;
};

export type InviteProblem = "revoked" | "expired" | "exhausted";

export function inviteProblem(invite: InviteState, now: Date = new Date()): InviteProblem | null {
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt && invite.expiresAt.getTime() <= now.getTime()) return "expired";
  if (invite.maxUses !== null && invite.useCount >= invite.maxUses) return "exhausted";
  return null;
}

export const INVITE_PROBLEM_LABELS: Record<InviteProblem, string> = {
  revoked: "Bu davet iptal edilmiş.",
  expired: "Bu davetin süresi dolmuş.",
  exhausted: "Bu davetin kullanım hakkı dolmuş.",
};
