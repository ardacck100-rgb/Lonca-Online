/**
 * Expo config plugin: release derlemesinde R8'e (kod küçültme) ek koruma kuralları.
 *
 * WorkManager (expo-background-task getirir) veritabanını Room ile kurar ve WorkDatabase_Impl'i
 * yansıma ile parametresiz kurucusundan oluşturur. Room 2.6'nın kuralı sınıfı tutar ama R8'in tam
 * modunda kurucuyu korumaz; kurucu silinince uygulama açılışta "NoSuchMethodException:
 * WorkDatabase_Impl.<init>" ile kapanıyordu (v0.2.0–0.2.2).
 */
const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

const MARK = "# with-proguard-rules";
const RULES = `
${MARK}
# Room veritabanları yansıma ile parametresiz kurucudan oluşturulur (WorkManager'ın WorkDatabase_Impl'i).
-keep class * extends androidx.room.RoomDatabase { <init>(); }
`;

module.exports = function withProguardRules(config) {
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, "app", "proguard-rules.pro");
      const current = fs.readFileSync(file, "utf8");
      if (!current.includes(MARK)) fs.writeFileSync(file, current.trimEnd() + "\n" + RULES);
      return cfg;
    },
  ]);
};
