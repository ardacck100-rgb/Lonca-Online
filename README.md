# 🛡️ Lonca Online

MMORPG klanları ve arkadaş grupları için **oyundan bağımsız** lonca yönetim paneli.
Knight Online, Rise Online, Metin2 veya listede olmayan herhangi bir oyun: hepsi bir **oyun şablonuyla** çalışır.
Arayüz Türkçe ve mobil öncelikli.

| Katman | Teknoloji |
|---|---|
| Uygulama | Next.js 16 (App Router, Cache Components, Server Actions) · React 19 · TypeScript |
| Arayüz | Tailwind CSS 4 |
| Veritabanı | PostgreSQL 16 (Supabase uyumlu) · Drizzle ORM |
| Kimlik | Better Auth — e-posta/şifre + Discord OAuth |
| Test | Vitest (birim + DB entegrasyon) · Playwright (mobil uçtan uca) |

## Özellikler (MVP)

- **Giriş:** e-posta/şifre veya Discord. Aynı e-postayla gelen hesaplar birleşir.
- **Lonca:** oyun şablonu seçerek kurulur; sınıflar, level aralığı, party boyutu şablondan gelir.
- **Davet linki:** rol, kullanım sınırı ve süre seçilir; link Discord'a yapıştırılır, tıklayan kayıt olup katılır.
- **Üye listesi:** oyun içi isim, sınıf, level, rol (Lider / Yardımcı / Üye), arama ve sınıf filtresi,
  oyuna özel ek alanlar (KO: Irk, Metin2: Krallık), arketip dağılımı (tank / şifacı / hasar / destek).
- **Takvim:** etkinlik oluştur (tür, süre, yer, min. level, kontenjan); **Katılıyorum / Belki / Yokum**;
  kontenjan ve level kuralları sunucuda, satır kilidiyle uygulanır.
- **Yetkiler:** lider her şeyi, yardımcı etkinlik ve davetleri yönetir; liderlik devri, üye çıkarma, ayrılma.

Mimari, veri modeli ve kararlar: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**

## Hızlı başlangıç

Gerekenler: Node 22+, PostgreSQL 16 (Docker ile en kolayı).

```bash
docker compose up -d                 # yerel PostgreSQL
cp .env.example .env                 # BETTER_AUTH_SECRET'ı doldurun: openssl rand -base64 32
npm install
npm run db:migrate                   # tabloları oluşturur
npm run db:seed                      # oyun şablonlarını yükler (tekrar çalıştırmak güvenli)
npm run dev                          # http://localhost:3000
```

### Yayına alma: Vercel + Supabase

1. **Supabase:** yeni proje (bölge: Frankfurt). Project Settings → Database → Connection string.
2. **Vercel:** "Add New Project" → bu depo. Environment Variables:

   | Değişken | Değer |
   |---|---|
   | `DATABASE_URL` | Supabase **Transaction pooler** adresi (port 6543) |
   | `DATABASE_PREPARE` | `false` (transaction pooler prepared statement desteklemez) |
   | `DATABASE_MIGRATION_URL` | Supabase **Session pooler** adresi (port 5432) — migration'lar için |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` çıktısı |
   | `BETTER_AUTH_URL` | Sitenin adresi, ör. `https://lonca-online.vercel.app` |

3. Deploy. `vercel-build` betiği her yayında **migration'ları uygular ve oyun şablonlarını günceller**,
   sonra derler; elle komut çalıştırmanız gerekmez.

> Not: Preview (dal) yayınları da aynı veritabanına migration uygular. Ayrı bir test veritabanı
> isterseniz Vercel'de Preview ortamı için farklı `DATABASE_*` değerleri tanımlayın.

### Discord ile giriş

[Discord Developer Portal](https://discord.com/developers/applications)'da uygulama oluşturun,
OAuth2 redirect adresi olarak `{BETTER_AUTH_URL}/api/auth/callback/discord` ekleyin ve
`DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` değerlerini `.env`'e yazın. Anahtarlar yoksa buton gizlenir.

### Android uygulaması (APK)

`android/` klasörü siteyi tam ekran açan küçük bir Android kabuğudur
([Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity)). Ekranlar siteden
gelir; site güncellenince uygulamayı yeniden kurmak gerekmez. Kullanıcılar APK'yı sitenin `/indir`
sayfasından indirir.

Bir kerelik kurulum:

1. **İmza anahtarı.** `keytool -genkeypair -keystore release.jks -storetype PKCS12 -alias lonca -keyalg RSA -keysize 4096 -validity 10000`
   ile oluşturun ve yedekleyin (kaybolursa güncellemeler eski kurulumun üstüne yüklenemez).
2. **GitHub sırları** (Settings → Secrets and variables → Actions):
   `ANDROID_KEYSTORE_BASE64` (`base64 -w0 release.jks` çıktısı), `ANDROID_KEYSTORE_PASSWORD`,
   `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Aynı sayfadaki **Variables** sekmesine `SITE_URL`
   (ör. `https://lonca-online.vercel.app`) ekleyin.
3. **Vercel:** `ANDROID_CERT_SHA256` = anahtarın SHA-256 parmak izi
   (`keytool -list -v -keystore release.jks` → `SHA256:` satırı). Site bunu
   `/.well-known/assetlinks.json` üzerinden yayınlar; Android uygulamanın siteye ait olduğunu böyle
   doğrular ve adres çubuğunu gizler.

Yeni sürüm: GitHub → **Actions → Android APK → Run workflow**. İş akışı imzalı APK'yı üretir,
`public/indir/` altına commit eder; Vercel'in yeni yayınıyla `/indir` sayfasındaki buton güncellenir.

Yerelde derlemek için JDK 21 ve Android SDK (platform 36) gerekir:
`cd android && ./gradlew assembleRelease -PsiteUrl=https://...` (imza değişkenleri yoksa debug anahtarıyla imzalanır).

## Yeni oyun eklemek

1. `src/features/games/templates/` altına bir dosya ekleyin (sınıflar + her sınıfın **arketipi**, level aralığı,
   party boyutu, para birimi, isteğe bağlı ek alanlar).
2. `templates/index.ts` içinde kaydedin.
3. `npm run db:seed`.

Kodda başka değişiklik gerekmez; şablon hatalıysa (çift sınıf anahtarı, ters level aralığı…) yükleme anında hata verir.

## Komutlar

| Komut | Açıklama |
|---|---|
| `npm run dev` / `build` / `start` | Geliştirme / üretim derlemesi / üretim sunucusu |
| `npm run typecheck` · `npm run lint` | Tip ve lint kontrolü |
| `npm test` | Birim testleri; `TEST_DATABASE_URL` tanımlıysa DB kısıt testleri de çalışır |
| `npm run test:e2e` | Playwright mobil akış testi (`E2E_DATABASE_URL`, ayrı bir veritabanı sıfırlanır) |
| `npm run db:generate` | Şema değişikliğinden yeni migration üretir |
| `npm run db:migrate` · `db:seed` · `db:studio` | Migration uygula · şablonları yükle · Drizzle Studio |

## Yol haritası

Veri modeli bunlar için hazır (bkz. mimari dokümanı):

- [ ] Sınıf dengesine göre otomatik party önerisi
- [ ] Lonca kasası ve loot dağıtım kaydı
- [ ] Discord botu ve etkinlik hatırlatmaları
- [ ] Herkese açık lonca sayfaları ve katılım istekleri
