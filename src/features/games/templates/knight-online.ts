import { defineTemplate } from "../define";

export default defineTemplate({
  key: "knight-online",
  name: "Knight Online",
  minLevel: 1,
  maxLevel: 83,
  partySize: 8,
  currencyName: "Noah",
  classes: [
    { key: "warrior", name: "Warrior", archetype: "tank", color: "red" },
    { key: "rogue-archer", name: "Rogue (Okçu)", archetype: "ranged_dps", color: "green" },
    { key: "rogue-assassin", name: "Rogue (Suikastçı)", archetype: "melee_dps", color: "emerald" },
    { key: "mage", name: "Mage", archetype: "ranged_dps", color: "violet" },
    { key: "priest", name: "Priest", archetype: "healer", color: "amber" },
    { key: "kurian", name: "Kurian / Porutu", archetype: "support", color: "sky" },
  ],
  memberFields: [
    {
      key: "nation",
      label: "Irk",
      type: "select",
      options: [
        { value: "el-morad", label: "El Morad" },
        { value: "karus", label: "Karus" },
      ],
    },
  ],
  eventPresets: [
    { key: "csw", name: "Castle Siege War (CSW)", type: "pvp", durationMinutes: 60, note: "Haftalık kale kuşatması" },
    { key: "bdw", name: "Border Defence War", type: "pvp", durationMinutes: 30 },
    { key: "juraid", name: "Juraid Mountain", type: "pvp", durationMinutes: 60 },
    { key: "chaos", name: "Chaos Dungeon", type: "pvp", durationMinutes: 20 },
    { key: "lunar-war", name: "Lunar War", type: "pvp", durationMinutes: 60 },
    { key: "forgotten-temple", name: "Forgotten Temple", type: "dungeon", durationMinutes: 30 },
    { key: "under-the-castle", name: "Under the Castle", type: "dungeon", durationMinutes: 60 },
    { key: "bifrost", name: "Bifrost", type: "boss", durationMinutes: 60 },
    { key: "krowaz", name: "Krowaz Dominion", type: "boss", durationMinutes: 60 },
    { key: "clan-war", name: "Klan savaşı", type: "pvp", durationMinutes: 60 },
  ],
});
