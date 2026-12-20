import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Android uygulaması",
  description: "Lonca Online'ı Android telefonuna uygulama olarak kur.",
};

const APK_PATH = "/indir/lonca-online.apk";

/** APK, "Android APK" iş akışı tarafından public/indir/ altına konur; derleme anında okunur. */
function readApkInfo(): { versionName: string } | null {
  const dir = path.join(process.cwd(), "public", "indir");
  if (!existsSync(path.join(dir, "lonca-online.apk"))) return null;
  try {
    const info = JSON.parse(readFileSync(path.join(dir, "version.json"), "utf8")) as { versionName?: unknown };
    return { versionName: typeof info.versionName === "string" ? info.versionName : "" };
  } catch {
    return { versionName: "" };
  }
}

const STEPS = [
  "Aşağıdaki butona dokunup APK dosyasını indir.",
  "İndirme bitince dosyayı aç. Telefon \"bilinmeyen kaynak\" uyarısı verirse tarayıcına bu izni ver.",
  "Yükle'ye dokun. Lonca Online ana ekranına eklenir.",
  "Uygulamayı açıp sitedeki hesabınla giriş yap; loncaların ve etkinliklerin aynen gelir.",
];

export default function DownloadPage() {
  const apk = readApkInfo();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="Ana sayfa">
          <Logo />
        </Link>
      </header>

      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Android uygulaması</h1>
        <p className="text-muted">
          Lonca Online&apos;ı telefonuna uygulama olarak kur. Site ile aynı hesap ve veriler; güncellemeler
          otomatik gelir.
        </p>
      </section>

      <Card className="flex flex-col gap-4 p-5">
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {apk ? (
          <div className="flex flex-col gap-1">
            <a href={APK_PATH} download className={buttonClass()}>
              APK&apos;yı indir{apk.versionName ? ` (v${apk.versionName})` : ""}
            </a>
            <p className="text-xs text-muted">Android 7.0 ve üzeri · yaklaşık 4 MB</p>
          </div>
        ) : (
          <p className="rounded-lg border border-border bg-surface-2 p-3 text-sm text-muted">
            Uygulama dosyası henüz yayınlanmadı. Şimdilik siteyi tarayıcıdan kullanabilirsin.
          </p>
        )}
      </Card>

      <p className="text-sm text-muted">
        iPhone kullanıyorsan: siteyi Safari&apos;de aç, Paylaş → &quot;Ana Ekrana Ekle&quot;ye dokun.
      </p>
    </main>
  );
}
