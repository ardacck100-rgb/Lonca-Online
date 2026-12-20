import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * app.json'un üstüne derleme anında gelen değerler (GitHub Actions'taki APK iş akışı verir):
 *   VERSION_NAME → görünen sürüm, VERSION_CODE → Android'in artan sürüm numarası.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  version: process.env.VERSION_NAME || config.version,
  android: {
    ...config.android,
    versionCode: Number(process.env.VERSION_CODE || 1),
  },
});
