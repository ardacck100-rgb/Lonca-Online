# Sunucu ve APK yayını (geliştiriciler için)

> Uygulamayı kullananların bunlardan hiçbirini yapması gerekmez. Bu adımlar uygulamanın kendi
> sunucusunu kurmak ve APK yayınlamak içindir; bir kez yapılır.

Uygulamanın web adresi ve GitHub deposu `app.json` → `expo.extra` içinde (`webUrl`, `githubRepo`).
Depoyu çatallarsan bu iki değeri kendi adreslerinle değiştir.

## 1. Supabase projesi

1. [supabase.com](https://supabase.com) → **New project**. Bölge: **Central EU (Frankfurt)**.
2. **SQL Editor** → **New query** → [`supabase/kurulum.sql`](../supabase/kurulum.sql) dosyasının tamamını
   yapıştır → **Run**. Tablolar, güvenlik kuralları ve oyun şablonları kurulur.
3. **Authentication → Sign In / Providers → Email**: **Confirm email** seçeneğini kapat.
4. **Authentication → URL Configuration**:
   - **Site URL**: `https://<kullanıcı>.github.io/<depo>/` (bu depo için `https://ardacck100-rgb.github.io/Lonca-Online/`)
   - **Redirect URLs**: `https://<kullanıcı>.github.io/<depo>/**` ve `lonca://**`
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

**Depo herkese açık (public) olmalı**: arkadaşların APK'yı Releases'tan girişsiz indirir, uygulama yeni
sürümü oradan kontrol eder ve davet/şifre sayfaları ücretsiz GitHub Pages'te yayınlanır.
**Settings → General → Danger Zone → Change visibility → Public**.

**Settings → Pages → Build and deployment → Source: GitHub Actions**. Ardından Actions → **Web sayfası**
→ **Run workflow** (sonrakiler `web/` değişince kendiliğinden yayınlanır).

**Settings → Secrets and variables → Actions**:

| Sekme | Ad | Değer |
|---|---|---|
| Variables | `EXPO_PUBLIC_SUPABASE_URL` | Project URL |
| Variables | `EXPO_PUBLIC_SUPABASE_KEY` | Publishable key |
| Secrets | `ANDROID_KEYSTORE_BASE64` | İmza anahtarı (base64) |
| Secrets | `ANDROID_KEYSTORE_PASSWORD` | Anahtar deposu şifresi |
| Secrets | `ANDROID_KEY_ALIAS` | Anahtar adı |
| Secrets | `ANDROID_KEY_PASSWORD` | Anahtar şifresi |
| Secrets *(isteğe bağlı)* | `SUPABASE_DB_URL` | Supabase → Connect → **Session pooler** adresi (şifresiyle) |
| Secrets *(isteğe bağlı)* | `FDROID_KEYSTORE_BASE64` | F-Droid depo imza anahtarı (`base64 -w0 fdroid-repo.p12`) |
| Secrets *(isteğe bağlı)* | `FDROID_KEYSTORE_PASSWORD` | F-Droid depo anahtarının şifresi |

> İmza anahtarını kaybetme: aynı uygulamanın yeni sürümleri yalnızca aynı anahtarla imzalanırsa eski
> kurulumun üstüne yüklenir. Yeni anahtar üretmek için:
> `keytool -genkeypair -v -keystore release.jks -alias lonca -keyalg RSA -keysize 2048 -validity 10000`
> ve `base64 -w0 release.jks`.

## 3. Yeni sürüm yayınlamak

1. `app.json` → `expo.version` değerini artır (ör. `0.2.0` → `0.3.0`) ve `main`'e gönder.
2. Veritabanı değiştiyse önce 4. adımı yap: yeni APK yeni veritabanı fonksiyonlarını bekler.
3. **Releases → Draft a new release** → etiket `v0.3.0` (sürümle aynı) → **Publish**.
   **Android APK** iş akışı imzalı APK'yı derleyip o sürüme ekler (~15 dk).
4. Uygulamayı açan herkes ana ekranda "Yeni sürüm" kartını görür; dokununca APK iner ve eskisinin
   üstüne kurulur.
5. F-Droid deposu: `FDROID_KEYSTORE_*` secret'ları varsa **Web sayfası** iş akışı yeni APK'yı depoya
   kendiliğinden ekler. Yoksa 5. bölümdeki komutla dizini elle yenile ve `main`'e gönder.

Deneme derlemesi için: Actions → **Android APK** → **Run workflow** → çalıştırma sayfasındaki
**Artifacts** (zip içinde APK).

## 4. Veritabanı güncellemeleri

Yeni bir migration veya şablon değişikliği `main`'e gelince **Veritabanını güncelle** iş akışı
`SUPABASE_DB_URL` secret'ı varsa kendiliğinden uygular (elle de çalıştırılabilir). Secret yoksa
`supabase/migrations/` altındaki yeni dosyaları SQL Editor'de sırayla çalıştır.

## 5. F-Droid deposu

Uygulama resmi F-Droid'de değil (Firebase içeren `expo-notifications` ve lisans eksikliği yüzünden);
kendi F-Droid depomuz var: `https://ardacck100-rgb.github.io/Lonca-Online/fdroid/repo`.
Kullanıcı bu adresi F-Droid'e ekler, uygulamayı ve güncellemeleri oradan alır. APK'lar Releases'takilerle
aynıdır (aynı imza), bu yüzden APK ile kuranlar da F-Droid'den güncelleyebilir.

- `fdroid/metadata/`: F-Droid'de görünen ad, açıklama, ikon.
- `web/fdroid/repo/`: imzalı dizin (`entry.jar`, `index-v2.json`…). APK'lar depoya konmaz;
  **Web sayfası** iş akışı yayın sırasında dizinde adı geçen APK'ları Releases'tan indirir ve
  SHA-256'larını denetler.
- Dizin, F-Droid depo anahtarıyla (`fdroid-repo.p12`, takma ad `lonca-fdroid`) imzalanır. Bu anahtar
  APK imza anahtarından ayrıdır. Kaybolursa kullanıcılar depoyu silip yeni parmak iziyle yeniden eklemek
  zorunda kalır.

Dizini elle yenilemek (yeni sürüm ya da açıklama değişikliği):

```bash
pip install fdroidserver   # Java ve Android SDK build-tools da gerekir
FDROID_KEYSTORE=fdroid-repo.p12 FDROID_KEYSTORE_PASSWORD=... \
  scripts/fdroid-update.sh lonca-online-0.3.0.apk
```

Dizinde yalnızca verilen APK'lar yer alır; eski sürümleri tutmak istersen onları da ver.

## Discord ile giriş (isteğe bağlı)

1. [discord.com/developers](https://discord.com/developers/applications) → **New Application** →
   **OAuth2** → **Redirects**: `https://<proje>.supabase.co/auth/v1/callback` ekle. Client ID ve
   Client Secret'ı kopyala.
2. Supabase → **Authentication → Sign In / Providers → Discord**: Client ID ve Secret'ı gir, **Enable**.
3. Redirect URLs listesinde `lonca://**` olduğundan emin ol (1. bölüm, 4. adım).

Yeni APK gerekmez: uygulama Discord'un Supabase'te açık olduğunu kendisi görür ve giriş ekranında
**Discord ile devam et** düğmesini gösterir.
