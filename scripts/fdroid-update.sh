#!/usr/bin/env bash
# F-Droid deposunun imzalı dizinini (web/fdroid/repo) verilen APK'lardan yeniden üretir.
#   FDROID_KEYSTORE=depo-anahtari.p12 FDROID_KEYSTORE_PASSWORD=... scripts/fdroid-update.sh lonca-online-0.3.0.apk
# Gerekenler: fdroidserver (pip install fdroidserver), Java ve Android SDK build-tools (apksigner).
# APK'lar depoya konmaz; Pages iş akışı yayın sırasında onları GitHub Releases'tan indirir.
set -euo pipefail
: "${FDROID_KEYSTORE:?FDROID_KEYSTORE gerekli (depo imza anahtarı, .p12)}"
: "${FDROID_KEYSTORE_PASSWORD:?FDROID_KEYSTORE_PASSWORD gerekli}"
[ $# -gt 0 ] || { echo "Kullanım: $0 <apk>..." >&2; exit 1; }

root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

mkdir -p "$work/repo"
cp -r "$root/fdroid/metadata" "$work/"
cp "$root/web/icon.png" "$work/icon.png"
cp "$@" "$work/repo/"
keystore=$(cd "$(dirname "$FDROID_KEYSTORE")" && pwd)/$(basename "$FDROID_KEYSTORE")

cat > "$work/config.yml" <<CFG
sdk_path: ${ANDROID_HOME:-/opt/android-sdk}
repo_url: https://ardacck100-rgb.github.io/Lonca-Online/fdroid/repo
repo_name: Lonca Online
repo_description: >-
  Lonca Online uygulamasının resmi F-Droid deposu. MMORPG loncaları için üye, karakter ve etkinlik takvimi.
repo_icon: icon.png
archive_older: 0
repo_keyalias: lonca-fdroid
keystore: $keystore
keystorepass: $FDROID_KEYSTORE_PASSWORD
keypass: $FDROID_KEYSTORE_PASSWORD
keydname: CN=Lonca Online F-Droid, O=Lonca Online
CFG
chmod 600 "$work/config.yml"

(cd "$work" && fdroid update --pretty)

rm -rf "$root/web/fdroid/repo"
mkdir -p "$root/web/fdroid/repo"
(cd "$work/repo" && find . -type f ! -name '*.apk' ! -path './status/*' -exec cp --parents {} "$root/web/fdroid/repo/" \;)
echo "Güncellendi: web/fdroid/repo"
