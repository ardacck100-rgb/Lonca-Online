import Constants from "expo-constants";

type Extra = { githubRepo?: string; webUrl?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Uygulamanın sürümü (app.json → derlemede VERSION_NAME ile ezilebilir). */
export const APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

/** APK'ların yayınlandığı GitHub deposu (Releases). */
export const GITHUB_REPO = extra.githubRepo ?? "";

/** Davet ve şifre bağlantılarını uygulamaya yönlendiren web sayfası (GitHub Pages, web/ klasörü). */
export const WEB_URL = (extra.webUrl ?? "").replace(/\/+$/, "");

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? "";
