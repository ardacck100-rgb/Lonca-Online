import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const FEATURES = [
  ["Oyuna göre şablon", "Knight Online, Rise Online, Metin2 ya da kendi grubun: sınıflar ve level aralığı otomatik gelir."],
  ["Üye listesi", "Oyun içi isim, sınıf, level ve rol tek ekranda. Lider, yardımcı ve üye yetkileri ayrı."],
  ["Etkinlik takvimi", "CSW, boss, zindan… Herkes tek dokunuşla katılıyorum / belki / yokum der."],
  ["Davet linki", "Linki Discord'a at; arkadaşların kayıt olup doğrudan loncana katılsın."],
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6">
      <header className="flex items-center justify-between">
        <Logo />
        <ButtonLink href="/giris" variant="ghost" size="sm">
          Giriş yap
        </ButtonLink>
      </header>

      <section className="flex flex-col items-start gap-5 py-14 sm:py-20">
        <h1 className="max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Loncanı Excel&apos;den <span className="text-accent">kurtar.</span>
        </h1>
        <p className="max-w-xl text-lg text-muted">
          MMORPG klanları ve arkadaş grupları için üye, sınıf ve etkinlik yönetimi. Telefonda da rahat.
        </p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/kayit">Ücretsiz başla</ButtonLink>
          <ButtonLink href="/giris" variant="secondary">
            Hesabım var
          </ButtonLink>
        </div>
        <Link href="/indir" className="text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          📱 Android uygulamasını indir
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {FEATURES.map(([title, body]) => (
          <Card key={title} className="p-5">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{body}</p>
          </Card>
        ))}
      </section>
    </main>
  );
}
