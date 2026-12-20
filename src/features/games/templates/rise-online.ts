import { defineTemplate } from "../define";

// Not: Sınıf anahtarları (key) kalıcıdır, isimler değiştirilebilir. Rogue alt rolleri (Okçu /
// Suikastçı) party dengesinde farklı arketip oldukları için ayrı tutulur.
// Level sınırı resmi kaynakta net değil (Level Cap etkinliğinde 85 görülüyor); gerekirse güncelleyin.
export default defineTemplate({
  key: "rise-online",
  name: "Rise Online",
  minLevel: 1,
  maxLevel: 85,
  partySize: 8,
  currencyName: "Altın",
  classes: [
    { key: "warrior", name: "Warrior", archetype: "tank", color: "red" },
    { key: "archer", name: "Rogue (Okçu)", archetype: "ranged_dps", color: "green" },
    { key: "assassin", name: "Rogue (Suikastçı)", archetype: "melee_dps", color: "emerald" },
    { key: "mage", name: "Mage", archetype: "ranged_dps", color: "violet" },
    { key: "priest", name: "Priest", archetype: "healer", color: "amber" },
  ],
  memberFields: [
    {
      key: "race",
      label: "Irk",
      type: "select",
      options: [
        { value: "lunaskar", label: "Lunaskar" },
        { value: "protean", label: "Protean" },
      ],
    },
  ],
  eventPresets: [
    { key: "cdw", name: "Castle Defence War", type: "pvp", durationMinutes: 70, note: "2 haftada bir Cumartesi, 10 dk hazırlık + 60 dk" },
    { key: "titans-arena", name: "Titan's Arena", type: "pvp", durationMinutes: 60 },
    { key: "crystal-fortress", name: "Crystal Fortress War", type: "pvp", durationMinutes: 30 },
    { key: "blood-valley", name: "Blood Valley", type: "pvp", durationMinutes: 30 },
    { key: "deathmatch", name: "Deathmatch", type: "pvp", durationMinutes: 30, minLevel: 70 },
    { key: "inferno-temple", name: "Inferno Temple", type: "dungeon", durationMinutes: 30 },
    { key: "mount-race", name: "Mount Race", type: "other", durationMinutes: 30 },
    { key: "clan-war", name: "Klan savaşı", type: "pvp", durationMinutes: 60 },
  ],
});
