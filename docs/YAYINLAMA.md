# Sunucu ve APK yayını (geliştiriciler için)

> Uygulamayı kullananların bunlardan hiçbirini yapması gerekmez. Bu adımlar uygulamanın kendi
> sunucusunu kurmak ve APK yayınlamak içindir; bir kez yapılır.

Kaynak kod bu gizli depoda, APK'lar ve web sayfaları herkese açık
[lonca-online-releases](https://github.com/ardacck100-rgb/lonca-online-releases) deposunda durur. Adresleri `app.json` → `expo.extra`
içinde (`webUrl`, `githubRepo`) ve `web/app.js` başındadır.
Depoyu çatallarsan bunları kendi adreslerinle değiştir.

## 1. Supabase projesi

1. [supabase.com](https://supabase.com) → **New project**. Bölge: **Central EU (Frankfurt)**.
2. **SQL Editor** → **New query** → [`supabase/kurulum.sql`](../supabase/kurulum.sql) dosyasının tamamını
   yapıştır → **Run**. Tablolar, güvenlik kuralları ve oyun şablonları kurulur.
3. **Authentication → Sign In / Providers → Email**: **Confirm email** seçeneğini kapat.
4. **Authentication → URL Configuration**:
   - **Site URL**: `https://ardacck100-rgb.github.io/lonca-online-releases/`
   - **Redirect URLs**: `https://ardacck100-rgb.github.io/lonca-online-releases/**` ve `lonca://**`
5. **Project Settings → API Keys** (veya üstteki **Connect** düğmesi): **Project URL** ve
   **Publishable key** değerlerini not et. İkisi de gizli değildir, uygulamanın içine gömülür.

### E-posta gönderimi (şifre sıfırlama için gerekli)

Supabase'in yerleşik e-posta servisi **yalnızca proje ekibindeki adreslere** gönderir ve saatte birkaç
e-postayla sınırlıdır; arkadaşlarının şifre sıfırlama e-postası gitmez. Ücretsiz bir SMTP servisi bağla:

- **Brevo** (günde 300 e-posta, alan adı gerekmez): brevo.com → hesap aç → gönderen adresini doğrula →
  **SMTP & API → SMTP** sayfasındaki sunucu, port, kullanıcı ve SMTP anahtarını al.
- **Gmail** (günde ~500): Google hesabında 2 adımlı doğrulamayı aç → **Uygulama şifreleri** → yeni şifre.
  Sunucu `smtp.gmail.com`, port `465`, kullanıcı Gmail adresin, şifre uygulama şifresi.
  (Gönderen olarak Gmail adresin görünür.)

Supabase → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** → bilgileri gir.
Gönderen adı olarak `Lonca Online` yazabilirsin. Kaydettikten sonra **Rate limits** sayfasında saatlik
e-posta sınırını (ör. 30) kontrol et.

## 2. GitHub ayarları

**`lonca-online-releases` deposu herkese açık kalmalı**: kullanıcılar APK'yı oradan girişsiz indirir, uygulama
yeni sürümü oradan kontrol eder ve davet/şifre sayfaları oranın GitHub Pages'inde (`gh-pages` dalı) yayınlanır.
Bu kaynak kod deposu gizli kalabilir.

`web/` klasörü değişince sayfaları yayınla: `npm run publish:web` (o depoya gönderme yetkisi gerekir).

Bu depoda **Settings → Secrets and variables → Actions**:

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

## 3. Yeni sürüm yayınlamak

1. `app.json` → `expo.version` değerini artır (ör. `0.2.0` → `0.3.0`) ve `main`'e gönder.
2. Veritabanı değiştiyse önce 4. adımı yap: yeni APK yeni veritabanı fonksiyonlarını bekler.
3. **Releases → Draft a new release** → etiket `v0.3.0` (sürümle aynı) → **Publish**.
   **Android APK** iş akışı imzalı APK'yı derleyip o sürüme ekler (~15 dk).
4. Aynı APK'yı herkese açık depoda da yayınla; kullanıcılar ve uygulama yalnızca orayı görür:
   `gh release download v0.3.0 -p "*.apk"` ve ardından
   `gh release create v0.3.0 lonca-online-0.3.0.apk -R ardacck100-rgb/lonca-online-releases --title v0.3.0 --notes "Yenilikler"`.
5. Uygulamayı açan herkes ana ekranda "Yeni sürüm" kartını görür; dokununca APK iner ve eskisinin
   üstüne kurulur.

Deneme derlemesi için: Actions → **Android APK** → **Run workflow** → çalıştırma sayfasındaki
**Artifacts** (zip içinde APK).

## 4. Veritabanı güncellemeleri

Yeni bir migration veya şablon değişikliği `main`'e gelince **Veritabanını güncelle** iş akışı
`SUPABASE_DB_URL` secret'ı varsa kendiliğinden uygular (elle de çalıştırılabilir). Secret yoksa
`supabase/migrations/` altındaki yeni dosyaları SQL Editor'de sırayla çalıştır.

## Discord ile giriş (isteğe bağlı)

1. [discord.com/developers](https://discord.com/developers/applications) → **New Application** →
   **OAuth2** → **Redirects**: `https://<proje>.supabase.co/auth/v1/callback` ekle. Client ID ve
   Client Secret'ı kopyala.
2. Supabase → **Authentication → Sign In / Providers → Discord**: Client ID ve Secret'ı gir, **Enable**.
3. Redirect URLs listesinde `lonca://**` olduğundan emin ol (1. bölüm, 4. adım).

Yeni APK gerekmez: uygulama Discord'un Supabase'te açık olduğunu kendisi görür ve giriş ekranında
**Discord ile devam et** düğmesini gösterir.
