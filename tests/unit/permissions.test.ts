import { describe, expect, it } from "vitest";
import {
  can,
  canChangeRole,
  canEditCharacter,
  canRemoveMember,
  canTransferLeadership,
  invitableRoles,
} from "@/features/guilds/permissions";

describe("lonca yetkileri", () => {
  it("ayarları sadece lider değiştirir", () => {
    expect(can("leader", "guild.update")).toBe(true);
    expect(can("officer", "guild.update")).toBe(false);
    expect(can("member", "guild.update")).toBe(false);
  });

  it("etkinlik ve daveti lider + yardımcı yönetir", () => {
    for (const a of ["event.manage", "invite.manage"] as const) {
      expect(can("leader", a)).toBe(true);
      expect(can("officer", a)).toBe(true);
      expect(can("member", a)).toBe(false);
    }
  });

  it("yardımcı sadece üye rolüyle davet oluşturur", () => {
    expect(invitableRoles("leader")).toEqual(["officer", "member"]);
    expect(invitableRoles("officer")).toEqual(["member"]);
    expect(invitableRoles("member")).toEqual([]);
  });

  it("rolü sadece lider, başkası için ve lider olmayan role değiştirir", () => {
    expect(canChangeRole("leader", "member", "officer", false)).toBe(true);
    expect(canChangeRole("leader", "officer", "member", false)).toBe(true);
    expect(canChangeRole("leader", "member", "leader", false)).toBe(false);
    expect(canChangeRole("leader", "leader", "member", true)).toBe(false);
    expect(canChangeRole("officer", "member", "officer", false)).toBe(false);
  });

  it("çıkarma: rütbe hiyerarşisi; lider ayrılamaz", () => {
    expect(canRemoveMember("leader", "officer", false)).toBe(true);
    expect(canRemoveMember("officer", "member", false)).toBe(true);
    expect(canRemoveMember("officer", "officer", false)).toBe(false);
    expect(canRemoveMember("officer", "leader", false)).toBe(false);
    expect(canRemoveMember("member", "member", false)).toBe(false);
    expect(canRemoveMember("member", "member", true)).toBe(true);
    expect(canRemoveMember("leader", "leader", true)).toBe(false);
  });

  it("karakter: kendi her zaman, yönetim alt rütbeleri", () => {
    expect(canEditCharacter("member", "member", true)).toBe(true);
    expect(canEditCharacter("member", "member", false)).toBe(false);
    expect(canEditCharacter("officer", "member", false)).toBe(true);
    expect(canEditCharacter("officer", "leader", false)).toBe(false);
  });

  it("liderlik devri", () => {
    expect(canTransferLeadership("leader", false)).toBe(true);
    expect(canTransferLeadership("leader", true)).toBe(false);
    expect(canTransferLeadership("officer", false)).toBe(false);
  });
});
