import { APP_VERSION, GITHUB_REPO } from "@/lib/config";
import { isNewer } from "./version";

export type AvailableUpdate = { version: string; downloadUrl: string; pageUrl: string; notes: string };

type Release = {
  tag_name: string;
  html_url: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string }[];
};

let cached: Promise<AvailableUpdate | null> | null = null;

/**
 * GitHub Releases'taki son sürümü uygulamanın sürümüyle karşılaştırır. Ağ hatası, depo gizli
 * ya da sürüm yoksa sessizce null döner: güncelleme kontrolü uygulamayı asla engellemez.
 * Uygulama açık kaldığı sürece bir kez sorulur (GitHub kimliksiz istekleri saatte 60 ile sınırlar).
 */
export function checkForUpdate(force = false): Promise<AvailableUpdate | null> {
  if (!cached || force) cached = fetchLatest().catch(() => null);
  return cached;
}

async function fetchLatest(): Promise<AvailableUpdate | null> {
  if (!GITHUB_REPO) return null;
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!res.ok) return null;
  const r = (await res.json()) as Release;
  if (r.draft || r.prerelease || !isNewer(r.tag_name, APP_VERSION)) return null;
  const apk = r.assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
  return {
    version: r.tag_name.replace(/^v/, ""),
    downloadUrl: apk?.browser_download_url ?? r.html_url,
    pageUrl: r.html_url,
    notes: (r.body ?? "").trim(),
  };
}
