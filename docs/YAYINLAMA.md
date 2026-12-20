# Sunucu ve APK yayını (geliştiriciler için)

> Uygulamayı kullananların bunlardan hiçbirini yapması gerekmez. Bu adımlar uygulamanın kendi
> sunucusunu kurmak ve APK yayınlamak içindir; bir kez yapılır.

## 1. Supabase projesi

1. [supabase.com](https://supabase.com) → **New project**. Bölge: **Central EU (Frankfurt)**.
2. **SQL Editor** → **New query** → [`supabase/kurulum.sql`](../supabase/kurulum.sql) dosyasının tamamını
   yapıştır → **Run**. Tablolar, güvenlik kuralları ve oyun şablonları kurulur.
3. **Authentication → Sign In / Providers → Email**: **Confirm email** seçeneğini kapat.
   (Açık kalırsa her kayıtta onay e-postası gider; ücretsiz katmanın saatlik e-posta sınırı çok düşük.)
4. **Project Settings → API Keys** (veya üstteki **Connect** düğmesi): **Project URL** ve
   **Publishable key** değerlerini not et. İkisi de gizli değildir, uygulamanın içine gömülür.

## 2. GitHub ayarları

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

## 3. APK üretimi

- **Deneme:** Actions → **Android APK** → **Run workflow**. Bitince çalıştırma sayfasının altındaki
  **Artifacts** bölümünden indir (zip içinde APK).
- **Dağıtım:** **Releases → Draft a new release** → yeni etiket (ör. `v0.1.0`) → **Publish**.
  İş akışı APK'yı o sürüme ekler; arkadaşlarına sürüm sayfasının bağlantısını gönder.

Telefonda: APK'yı aç → "bilinmeyen kaynaklardan yükleme"ye izin ver → **Yükle**.

## 4. Veritabanı güncellemeleri

Yeni bir migration veya şablon değişikliği `main`'e gelince **Veritabanını güncelle** iş akışı
`SUPABASE_DB_URL` secret'ı varsa kendiliğinden uygular (elle de çalıştırılabilir). Secret yoksa
yeni migration dosyalarını SQL Editor'de sırayla çalıştır.

## Discord ile giriş (isteğe bağlı)

1. [discord.com/developers](https://discord.com/developers/applications) → yeni uygulama → **OAuth2**:
   Redirect olarak `https://<proje>.supabase.co/auth/v1/callback` ekle.
2. Supabase → **Authentication → Sign In / Providers → Discord**: Client ID ve Secret'ı gir, aç.
3. Supabase → **Authentication → URL Configuration → Redirect URLs**: `lonca://**` ekle.
4. GitHub Variables'a `EXPO_PUBLIC_DISCORD_ENABLED` = `true` ekle ve yeni APK üret.
