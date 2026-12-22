/**
 * Expo config plugin: çökme raporu (plugins/crash-report/CrashReport.kt).
 *
 * - CrashReportProvider (initOrder en yüksek) ana süreçte her şeyden önce hata yakalayıcısını kurar.
 * - Başlatıcı (MAIN/LAUNCHER) MainActivity'den CrashActivity'ye taşınır. CrashActivity ayrı bir süreçte
 *   (":crash") çalışır, React/Firebase/WorkManager yüklemez: bekleyen bir çökme kaydı varsa onu gösterir,
 *   yoksa hemen MainActivity'yi açar. Böylece uygulama açılışta çökse bile kayıt görülebilir.
 * Uzak bir servise hiçbir şey gönderilmez.
 */
const fs = require("fs");
const path = require("path");
const { AndroidConfig, withAndroidManifest, withDangerousMod, withMainApplication } = require("expo/config-plugins");

const SOURCE = path.join(__dirname, "crash-report", "CrashReport.kt");

function isLauncherFilter(filter) {
  const actions = (filter.action ?? []).map((a) => a.$["android:name"]);
  const categories = (filter.category ?? []).map((c) => c.$["android:name"]);
  return actions.includes("android.intent.action.MAIN") && categories.includes("android.intent.category.LAUNCHER");
}

module.exports = function withCrashReport(config) {
  const pkg = config.android?.package;
  if (!pkg) throw new Error("with-crash-report: android.package gerekli");

  config = withDangerousMod(config, [
    "android",
    (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/java", ...pkg.split("."));
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "CrashReport.kt"), fs.readFileSync(SOURCE, "utf8").replaceAll("__PACKAGE__", pkg));
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    const line = "    if (CrashReport.isCrashProcess()) return\n    CrashReport.install(this)";
    let src = cfg.modResults.contents;
    if (!src.includes("CrashReport.isCrashProcess()")) {
      const pattern = /override fun onCreate\(\) \{\s*super\.onCreate\(\)/;
      if (!pattern.test(src)) throw new Error("with-crash-report: MainApplication.onCreate bulunamadı");
      src = src.replace(pattern, (m) => `${m}\n${line}`);
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.activity = app.activity ?? [];
    const main = app.activity.find((a) => a.$["android:name"] === ".MainActivity");
    if (!main) throw new Error("with-crash-report: MainActivity bulunamadı");
    main["intent-filter"] = (main["intent-filter"] ?? []).filter((f) => !isLauncherFilter(f));

    if (!app.activity.some((a) => a.$["android:name"] === ".CrashActivity")) {
      app.activity.push({
        $: {
          "android:name": ".CrashActivity",
          "android:process": ":crash",
          "android:exported": "true",
          "android:theme": "@android:style/Theme.Translucent.NoTitleBar",
        },
        "intent-filter": [
          {
            action: [{ $: { "android:name": "android.intent.action.MAIN" } }],
            category: [{ $: { "android:name": "android.intent.category.LAUNCHER" } }],
          },
        ],
      });
    }

    app.provider = app.provider ?? [];
    if (!app.provider.some((p) => p.$["android:name"] === ".CrashReportProvider")) {
      app.provider.push({
        $: {
          "android:name": ".CrashReportProvider",
          "android:authorities": `${pkg}.crashreport`,
          "android:exported": "false",
          "android:initOrder": "2147483647",
        },
      });
    }
    return cfg;
  });

  return config;
};
