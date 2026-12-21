"""web/fdroid/repo/index-v2.json'da listelenen APK'ları GitHub Releases'tan aynı klasöre indirir.

Pages iş akışı çalıştırır; APK'lar depoya konmaz. Dosya adı lonca-online-<sürüm>.apk, etiket v<sürüm>.
Bir APK bulunamazsa ya da SHA-256'sı dizindekiyle uyuşmazsa hata verir: F-Droid istemcisinde kırık
indirme bırakmaktansa yayın durur.
"""
import hashlib
import json
import os
import pathlib
import shutil
import sys
import urllib.request

repo_slug = os.environ.get("GITHUB_REPOSITORY", "ardacck100-rgb/Lonca-Online")
repo = pathlib.Path("web/fdroid/repo")
index = json.loads((repo / "index-v2.json").read_text())
for package in index["packages"].values():
    for version in package["versions"].values():
        file = version["file"]
        name = file["name"].lstrip("/")
        tag = "v" + version["manifest"]["versionName"]
        url = f"https://github.com/{repo_slug}/releases/download/{tag}/{name}"
        target = repo / name
        with urllib.request.urlopen(url) as response, open(target, "wb") as out:
            shutil.copyfileobj(response, out)
        digest = hashlib.sha256(target.read_bytes()).hexdigest()
        if digest != file["sha256"]:
            sys.exit(f"{name}: SHA-256 dizindekiyle uyuşmuyor ({digest} != {file['sha256']})")
        print(f"{name} ({tag}) indirildi, SHA-256 doğru")
