/**
 * Expo config plugin: release APK'yı ortam değişkenlerindeki anahtarla imzalar.
 *   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD
 * Değişkenler yoksa (yerel deneme) Expo'nun varsayılanı olan debug anahtarı kullanılır.
 * android/ klasörü `expo prebuild` ile üretildiği için ayar burada, kodda tutulur.
 */
const { withAppBuildGradle } = require("expo/config-plugins");

const RELEASE_SIGNING = `
        release {
            if (System.getenv("ANDROID_KEYSTORE_PATH")) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('System.getenv("ANDROID_KEYSTORE_PATH")')) return cfg;

    gradle = gradle.replace(/signingConfigs\s*\{/, (m) => m + RELEASE_SIGNING);
    const releaseBlock = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
    if (!releaseBlock.test(gradle)) throw new Error("with-release-signing: release buildType bulunamadı");
    gradle = gradle.replace(
      releaseBlock,
      '$1signingConfig System.getenv("ANDROID_KEYSTORE_PATH") ? signingConfigs.release : signingConfigs.debug',
    );
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
