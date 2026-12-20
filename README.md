# Lonca Online

MMORPG loncaları ve arkadaş grupları için Android uygulaması: üyeler, karakterler, etkinlik takvimi
ve katılım. Oyundan bağımsızdır; Knight Online, Rise Online ve Metin2 şablonlarıyla gelir, yeni oyun
tek dosyayla eklenir.

**Özellikler**

- E-posta (ve isteğe bağlı Discord) ile giriş
- Lonca kurma, davet koduyla katılma; lider / yardımcı / üye rolleri
- Üye listesi: oyun içi ad, sınıf, level, alt karakterler; uygulamayı kullanmayan üyeyi elle ekleme
- Oyuna göre sınıf listesi, level aralığı, ırk/krallık gibi ek alanlar
- Etkinlik takvimi: oyuna özel hazır etkinlikler (CSW, Juraid, Lonca Savaşı…), Katılıyorum / Belki /
  Yokum, kontenjan ve minimum level

Teknoloji: Expo (React Native, TypeScript) · Supabase (PostgreSQL, Auth, RLS). Ayrı sunucu yok.
Ayrıntılar: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Kurulum (bir kez)

### 1. Supabase projesi

1. [supabase.com](https://supabase.com) → **New project**. Bölge: **Central EU (Frankfurt)**.
2. **SQL Editor** → **New query** → [`supabase/kurulum.sql`](supabase/kurulum.sql) dosyasının tamamını
   yapıştır → **Run**. Tablolar, güvenlik kuralları ve oyun şablonları kurulur.
3. **Authentication → Sign In / Providers → Email**: **Confirm email** seçeneğini kapat.
   (Açık kalırsa her kayıtta onay e-postası gider; ücretsiz katmanın saatlik e-posta sınırı çok düşük.)
4. **Project Settings → API Keys** (veya üstteki **Connect** düğmesi): **Project URL** ve
   **Publishable key** değerlerini not et. İkisi de gizli değildir, uygulamanın içine gömülür.

### 2. GitHub ayarları

Depo → **Settings → Secrets and variables → Actions**:

| Sekme | Ad | Değer |
|---|---|---|
| Variables | `EXPO_PUBLIC_SUPABASE_URL` | Project URL |
| Variables | `EXPO_PUBLIC_SUPABASE_KEY` | Publishable key |
| Secrets | `ANDROID_KEYSTORE_BASE64` | İmza anahtarı (base64) |
| Secrets | `ANDROID_KEYSTORE_PASSWORD` | Anahtar deposu şifresi |
| Secrets | `ANDROID_KEY_ALIAS` | Anahtar adı |
| Secrets | `ANDROID_KEY_PASSWORD` | Anahtar şifresi |
| Secrets *(isteğe bağlı)* | `SUPABASE_DB_URL` | Supabase → Connect → **Session pooler** adresi (şifresiyle) |

> İmza anahtarını kaybetme: aynı uygulamanın yeni sürümleri yalnızca aynı anahtarla imzalanırsa eski
> kurulumun üstüne yüklenir. Yeni anahtar üretmek için:
> `keytool -genkeypair -v -keystore release.jks -alias lonca -keyalg RSA -keysize 2048 -validity 10000`
> ve `base64 -w0 release.jks`.

### 3. APK üretimi

- **Deneme:** Actions → **Android APK** → **Run workflow**. Bitince çalıştırma sayfasının altındaki
  **Artifacts** bölümünden indir (zip içinde APK).
- **Dağıtım:** **Releases → Draft a new release** → yeni etiket (ör. `v0.1.0`) → **Publish**.
  İş akışı APK'yı o sürüme ekler; arkadaşlarına sürüm sayfasının bağlantısını gönder.

Telefonda: APK'yı aç → "bilinmeyen kaynaklardan yükleme"ye izin ver → **Yükle**.

### 4. Veritabanı güncellemeleri

Yeni bir migration veya şablon değişikliği `main`'e gelince **Veritabanını güncelle** iş akışı
`SUPABASE_DB_URL` secret'ı varsa kendiliğinden uygular (elle de çalıştırılabilir). Secret yoksa
yeni migration dosyalarını SQL Editor'de sırayla çalıştır.

### Discord ile giriş (isteğe bağlı)

1. [discord.com/developers](https://discord.com/developers/applications) → yeni uygulama → **OAuth2**:
   Redirect olarak `https://<proje>.supabase.co/auth/v1/callback` ekle.
2. Supabase → **Authentication → Sign In / Providers → Discord**: Client ID ve Secret'ı gir, aç.
3. Supabase → **Authentication → URL Configuration → Redirect URLs**: `lonca://**` ekle.
4. GitHub Variables'a `EXPO_PUBLIC_DISCORD_ENABLED` = `true` ekle ve yeni APK üret.

---

## Geliştirme

Gereken: Node 22, Docker (yerel Supabase için).

```bash
npm install
npm run db:start          # yerel Supabase (migration + şablonlar yüklenir)
cp .env.example .env      # yerel adresler hazır
npm run web               # tarayıcıda telefon görünümü; ya da npm start + Android emülatörü
```

| Komut | Ne yapar |
|---|---|
| `npm run typecheck` / `npm run lint` | Tip ve lint kontrolü |
| `npm test` | Birim testleri; `TEST_SUPABASE_URL` / `TEST_SUPABASE_KEY` varsa veritabanı testleri de |
| `npm run build:web && npm run test:e2e` | Telefon boyutunda uçtan uca test |
| `npm run db:reset` | Yerel veritabanını sıfırla |
| `npm run db:templates` | Şablon SQL'ini ve `kurulum.sql`'i yeniden üret |
| `npm run db:types` | `src/lib/database.types.ts`'i yeniden üret |

Yerel APK: `npx expo prebuild -p android` ve `cd android && ./gradlew assembleRelease`
(JDK 17 ve Android SDK gerekir; imza için `ANDROID_KEYSTORE_*` ortam değişkenleri).

### Yeni oyun eklemek

1. `src/features/games/templates/` içine `yeni-oyun.ts` ekle (diğerlerini örnek al) ve `index.ts`'e kaydet.
2. `npm run db:templates` → değişen SQL dosyalarını commit et.
3. `main`'e gönderince iş akışı şablonu Supabase'e yazar; uygulama güncellemesi gerekmez.

### Veritabanı değişikliği

`npx supabase migration new <ad>` → SQL'i yaz → `npm run db:reset` ile dene → `npm run db:templates`
(kurulum.sql güncellenir) → `npm run db:types`.
