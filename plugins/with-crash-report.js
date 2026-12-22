/**
 * Expo config plugin: çökme raporu (plugins/crash-report/CrashReport.kt).
 * Uygulama çökerse hata kaydı telefonda saklanır ve React'i yüklemeyen ayrı bir ekranda gösterilir;
 * kullanıcı kaydı kopyalayıp gönderebilir. Uzak bir servise hiçbir şey gönderilmez.
 */
const fs = require("fs");
const path = require("path");
const { AndroidConfig, withAndroidManifest, withDangerousMod, withMainActivity, withMainApplication } = require("expo/config-plugins");

const SOURCE = path.join(__dirname, "crash-report", "CrashReport.kt");

function insertAfter(contents, pattern, line, name) {
  if (contents.includes(line.trim())) return contents;
  if (!pattern.test(contents)) throw new Error(`with-crash-report: ${name} içinde ${pattern} bulunamadı`);
  return contents.replace(pattern, (m) => `${m}\n${line}`);
}

module.exports = function withCrashReport(config) {
  const pkg = config.android?.package;
  if (!pkg) throw new Error("with-crash-report: android.package gerekli");

  config = withDangerousMod(config, [
    "android",
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/java", ...pkg.split("."));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "CrashReport.kt"), fs.readFileSync(SOURCE, "utf8").replace("__PACKAGE__", pkg));
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    cfg.modResults.contents = insertAfter(
      cfg.modResults.contents,
      /override fun onCreate\(\) \{\s*super\.onCreate\(\)/,
      "    CrashReport.install(this)\n    if (CrashReport.isCrashProcess(this)) return",
      "MainApplication",
    );
    return cfg;
  });

  config = withMainActivity(config, (cfg) => {
    cfg.modResults.contents = insertAfter(
      cfg.modResults.contents,
      /super\.onCreate\((null|savedInstanceState)\)/,
      "    if (CrashReport.openIfPending(this)) { finish(); return }",
      "MainActivity",
    );
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.activity = app.activity ?? [];
    if (!app.activity.some((a) => a.$["android:name"] === ".CrashActivity")) {
      app.activity.push({
        $: {
          "android:name": ".CrashActivity",
          "android:process": ":crash",
          "android:exported": "false",
          "android:excludeFromRecents": "true",
          "android:theme": "@android:style/Theme.DeviceDefault.NoActionBar",
        },
      });
    }
    return cfg;
  });

  return config;
};
