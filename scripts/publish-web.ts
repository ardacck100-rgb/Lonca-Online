/**
 * web/ klasörünü herkese açık depodaki GitHub Pages'e (gh-pages dalı) yayınlar: npm run publish:web
 * Kaynak kod deposu gizli olduğu için Pages burada açılamaz; yalnızca web/ içindeki dosyalar gönderilir.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const repo: string = JSON.parse(readFileSync("app.json", "utf8")).expo.extra.githubRepo;
const url = `https://github.com/${repo}.git`;
const dir = mkdtempSync(join(tmpdir(), "lonca-web-"));
const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
const config = (key: string) => execFileSync("git", ["config", key], { encoding: "utf8" }).trim();

try {
  git("init", "-q", "-b", "gh-pages");
  git("config", "user.name", config("user.name"));
  git("config", "user.email", config("user.email"));
  git("remote", "add", "origin", url);
  if (git("ls-remote", "--heads", "origin", "gh-pages")) {
    git("fetch", "-q", "--depth", "1", "origin", "gh-pages");
    git("reset", "-q", "--soft", "FETCH_HEAD");
  }
  cpSync("web", dir, { recursive: true });
  writeFileSync(join(dir, ".nojekyll"), "");
  git("add", "-A");
  if (git("status", "--porcelain")) {
    git("commit", "-q", "-m", "Web sayfalarını güncelle");
    git("push", "-q", "origin", "gh-pages");
    console.log(`Yayınlandı: ${repo} (gh-pages)`);
  } else {
    console.log("Değişiklik yok.");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
