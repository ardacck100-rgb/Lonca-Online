// Ortak: uygulama paketi, depo ve son APK bağlantısı.
window.LONCA = {
  pkg: "com.loncaonline.app",
  repo: "ardacck100-rgb/lonca-online-releases",
  home: new URL("./", document.currentScript.src).href,
  /** lonca://<path> bağlantısını Android'de açan intent adresi; uygulama yoksa indirme sayfasına döner. */
  intent(path) {
    const fallback = encodeURIComponent(this.home);
    return `intent://${path}#Intent;scheme=lonca;package=${this.pkg};S.browser_fallback_url=${fallback};end`;
  },
  isAndroid: /android/i.test(navigator.userAgent),
  async latestApk() {
    const releases = `https://github.com/${this.repo}/releases/latest`;
    try {
      const r = await fetch(`https://api.github.com/repos/${this.repo}/releases/latest`);
      if (!r.ok) return { url: releases, version: null };
      const j = await r.json();
      const apk = (j.assets || []).find((a) => a.name.toLowerCase().endsWith(".apk"));
      return { url: apk ? apk.browser_download_url : j.html_url, version: j.tag_name };
    } catch {
      return { url: releases, version: null };
    }
  },
};
