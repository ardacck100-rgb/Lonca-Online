import { defineTemplate } from "../define";

export default defineTemplate({
  key: "metin2",
  name: "Metin2",
  minLevel: 1,
  maxLevel: 120,
  partySize: 8,
  currencyName: "Yang",
  classes: [
    { key: "warrior", name: "Savaşçı", archetype: "tank", color: "red" },
    // Okçu, Ninja'nın bir öğretisi; party dengesinde uzak hasar olduğu için ayrı tutulur.
    { key: "ninja", name: "Ninja (Suikastçı)", archetype: "melee_dps", color: "emerald" },
    { key: "ninja-archer", name: "Ninja (Okçu)", archetype: "ranged_dps", color: "green" },
    { key: "sura", name: "Sura", archetype: "melee_dps", color: "violet" },
    { key: "shaman", name: "Şaman", archetype: "healer", color: "amber" },
    { key: "lycan", name: "Lycan", archetype: "melee_dps", color: "orange" },
  ],
  memberFields: [
    {
      key: "kingdom",
      label: "Krallık",
      type: "select",
      options: [
        { value: "shinsoo", label: "Shinsoo" },
        { value: "chunjo", label: "Chunjo" },
        { value: "jinno", label: "Jinno" },
      ],
    },
    // 120 sonrası şampiyon (rebirth benzeri) ilerlemesi için. Sistem gelene kadar boş bırakılabilir.
    { key: "champion", label: "Şampiyon seviyesi", type: "number", min: 0, max: 999 },
  ],
  eventPresets: [
    { key: "guild-war", name: "Lonca Savaşı", type: "pvp", durationMinutes: 60 },
    { key: "kingdom-war", name: "Krallık Savaşı", type: "pvp", durationMinutes: 60 },
    { key: "meley", name: "Meley'in İni (Lonca)", type: "boss", durationMinutes: 60, note: "Sadece loncalar girebilir" },
    { key: "dragon-room", name: "Ejderha Odası", type: "boss", durationMinutes: 30 },
    { key: "demon-tower", name: "Şeytan Kulesi", type: "dungeon", durationMinutes: 60 },
    { key: "nemere", name: "Nemere'nin Gözetleme Kulesi", type: "dungeon", durationMinutes: 60 },
    { key: "ox", name: "OX Yarışması", type: "other", durationMinutes: 30 },
  ],
});
