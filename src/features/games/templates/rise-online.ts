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
});
