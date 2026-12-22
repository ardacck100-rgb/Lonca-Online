# Lonca Online — Mimari

Android uygulaması (Expo / React Native) + Supabase (PostgreSQL, Auth). Ayrı bir sunucu yoktur:
uygulama doğrudan Supabase'e bağlanır, güvenlik kuralları veritabanının içindedir.

```
Telefon (APK)  ──supabase-js──▶  Supabase
  ekranlar                         Auth (e-posta, Discord)
  okuma: tablolar / görünümler     PostgREST ─▶ RLS politikaları (okuma)
  yazma: rpc("create_guild", …)               └▶ SECURITY DEFINER fonksiyonlar (yazma + iş kuralları)
```

## 1. Veritabanı şeması

`supabase/migrations/` altında üç dosya: **şema**, **güvenlik** (RLS, görünümler), **API** (fonksiyonlar).

| Tablo | Ne tutar | Önemli kurallar |
|---|---|---|
| `profiles` | Kullanıcının görünen adı | `auth.users`'a bağlı; kayıtta tetikleyiciyle oluşur |
| `game_templates` | Oyun: level aralığı, party boyutu, para birimi, ek alanlar, hazır etkinlikler | Herkes okuyabilir |
| `game_classes` | Oyunun sınıfları + **arketip** (tank, healer, melee_dps…) | `(template_id, key)` tekil |
| `guilds` | Lonca: ad, slug, oyun, sunucu, saat dilimi, görünürlük | Oyun sonradan değişmez |
| `guild_members` | Üyelik ve rol (lider / yardımcı / üye) | Lonca başına tek lider; `user_id` boşsa **hesapsız üye** |
| `characters` | Karakter: ad, sınıf, level, ana karakter mi, oyuna özel alanlar | Üye başına tek ana karakter; lonca içinde ad tekil |
| `guild_invites` | Davet kodu, rol, kullanım sınırı, süre | Belirli bir hesapsız üyeye bağlanabilir (tek kullanımlık) |
| `events` | Etkinlik: tür, oyun etkinliği (`preset_key`), zaman (UTC), kontenjan, min. level | Haftalık tekrarlar ayrı satır, `series_id` ile bağlı |
| `event_attendances` | Katılıyorum / Belki / Yokum + hangi karakterle | Kontenjan ve min. level kontrolü |

**Kiracı izolasyonu:** lonca verisi tutan her tabloda `guild_id` var. `characters` ve
`event_attendances` aynı loncaya **bileşik yabancı anahtarla** bağlı; başka loncanın etkinliğine
üye yazmak veritabanı hatası verir.

### Oyun şablonları

- **Tanım kodda, çalışma anında veritabanında.** `src/features/games/templates/*.ts` tip güvenli
  tanımlardır; `npm run db:templates` bunlardan `supabase/templates.sql` üretir (idempotent upsert).
- **Oyundan bağımsızlığın anahtarı `archetype`.** "Rahip", "Şaman", "Priest" farklı isimler ama hepsi
  `healer`; party önerisi isimlere değil arketiplere bakacak.
- **Oyuna özel alanlar** (`member_fields`): KO'da ırk, Metin2'de krallık ve şampiyon seviyesi gibi. Şablon alanı
  tanımlar, değer `characters.attributes` içinde saklanır; form otomatik çizilir, veritabanı doğrular.
- **Oyuna özel etkinlikler** (`event_presets`): CSW, Juraid, Lonca Savaşı… Formda seçilince başlık, tür
  ve süre dolar. `events.type` genel kategori olarak kalır.

### Güvenlik modeli

- İstemci tabloları **yalnızca okur**; her satırı RLS süzer (`private.is_member(guild_id)`).
- Tüm yazmalar `public` şemadaki **fonksiyonlardan** geçer (`create_guild`, `save_event`,
  `set_attendance`…). Yetki ve iş kuralları orada, tek yerde kontrol edilir; istemci atlatamaz.
- Hatalar `P0001` koduyla Türkçe mesaj + alan adı (hint) olarak döner; form ilgili alanın altında gösterir.
- `anon` rolü sadece oyun şablonlarını okuyabilir.

### Sonraki aşamalar için hazır kancalar

| Özellik | Eklenecek tablolar | Bugün hazır olan |
|---|---|---|
| Otomatik party önerisi | `parties`, `party_slots (party_id, guild_id, character_id)` | `game_classes.archetype`, `game_templates.party_size`, `event_attendances.character_id`, `characters.level` |
| Lonca kasası | `treasury_entries` (yalnız eklenen defter; bakiye = toplam) | `game_templates.currency_name` |
| Loot kaydı | `loot_entries (guild_id, event_id?, item_name, recipient_member_id, …)` | `events`, `guild_members` |
| Discord botu, hatırlatmalar | `guild_integrations`, `event_reminders` | Supabase Auth'taki Discord kimliği, `events.starts_at` (UTC), `guilds.timezone` |
| Herkese açık loncalar | `guild_join_requests` | `guilds.slug`, `guilds.visibility`, her tabloda `guild_id` |

### Tekrarlayan etkinlikler ve hesap silme

- **Haftalık tekrar = ayrı satırlar.** `save_event(..., p_repeat_weeks)` en fazla 12 hafta için ayrı
  etkinlikler üretir; her tekrarın kendi katılım listesi olur ve tek tek düzenlenebilir. Tarih,
  loncanın saat diliminde hesaplanır: yaz saatine geçilse de "Cumartesi 21:00" hep 21:00 kalır.
  `delete_event(id, 'following')` serinin bu ve sonraki tekrarlarını siler.
- **Hesap silme** (`delete_my_account`): başka üyeleri olan loncanın lideri önce devretmeli. Tek başına
  liderlik ettiği loncalar silinir; diğer loncalarda üyelik hesapsız üyeye dönüşür (karakterler ve
  geçmiş katılımlar lonca kaydında kalır), sonra giriş hesabı silinir.

## 2. Bildirim, güncelleme ve bağlantılar

### Bildirimler (sunucusuz)

Telefon, yaklaşan 14 günün etkinliklerini çeker ve **yerel bildirim** zamanlar (`expo-notifications`).
Push sunucusu, Firebase ya da Supabase Edge Function yok. Liste şu anlarda tazelenir: uygulama
açılınca, öne gelince, katılım ya da etkinlik değişince ve **arka plan görevinde**
(`expo-background-task`, Android'de ~30 dakikada bir, pil durumuna göre sistem belirler).
Arka plan görevi daha önce görmediği etkinlikler için "Yeni etkinlik" bildirimi de gösterir.
Planlama saf fonksiyonlardadır (`features/notifications/plan.ts`) ve birim testlidir.
Sınır: telefon kapalıyken ya da uzun süre uykudaysa yeni etkinlik haberi gecikir; anlık push
gerekirse ileride bir Edge Function + FCM eklenebilir, uygulama tarafı aynı kalır.

### Güncellemeler

APK'lar GitHub Releases'ta yayınlanır. Uygulama açılınca GitHub'ın herkese açık API'sinden son
sürümü okur, kendi sürümüyle karşılaştırır ve yenisi varsa ana ekranda indirme kartı gösterir.
Kontrol başarısız olursa sessizce atlanır; uygulamayı asla engellemez.

### Çökme raporu

`plugins/with-crash-report.js` Android'e yakalanmamış hata yakalayıcısı ekler (JS'in ölümcül hataları da
buradan geçer). Hata kaydı uygulamanın dosyalarına yazılır ve ayrı bir süreçte (`:crash`) çalışan, React'i
yüklemeyen bir ekran açılır; uygulama her açılışta çökse bile kayıt görünür. Kullanıcı kaydı kopyalar ya da
paylaşır, "Uygulamayı yeniden aç" kaydı siler. Uzak bir hata servisi yok; hiçbir şey kendiliğinden gönderilmez.

### Web sayfası (GitHub Pages, `web/`)

E-posta ve sohbet uygulamaları `lonca://` bağlantılarını tıklanabilir göstermez. Bu yüzden:

- **Davet:** paylaşılan bağlantı `…/davet/?k=KOD`. Sayfa Android `intent://` ile uygulamayı açar;
  uygulama yoksa indirme sayfasına düşer. Kod sayfada da yazılıdır.
- **Şifre sıfırlama:** Supabase e-postadaki bağlantıyı doğruladıktan sonra `…/sifre/?code=…` adresine
  yönlendirir; sayfa kodu `lonca://sifre-yenile` ile uygulamaya taşır. PKCE akışı olduğundan kod
  yalnızca isteğin yapıldığı telefonda oturuma çevrilebilir.
- **Ana sayfa:** son APK'nın indirme bağlantısı ve e-posta onayı dönüşleri (Supabase Site URL).
- **F-Droid deposu (`/fdroid/repo`):** imzalı dizin depoda, APK'lar yayın anında Releases'tan
  indirilir. Resmi F-Droid yerine kendi depomuz: `expo-notifications` Firebase Messaging getirir ve
  resmi F-Droid kaynaktan derleyip kendi anahtarıyla imzalar; kendi depomuzda APK aynı kalır.

### Discord girişi

Düğme, Supabase'in herkese açık `auth/v1/settings` uç noktasında Discord açık görünürse çıkar;
Discord'u açmak için yeni APK gerekmez. Dönüş `lonca://auth-callback`; Android dönüşü bazen
derin bağlantı olarak verdiğinden aynı kod `src/app/auth-callback.tsx` ekranında da tamamlanır.

## 3. Klasör yapısı

```
src/
  app/                      Ekranlar (expo-router, dosya = rota)
    (auth)/                 giris, kayit
    (app)/                  giriş gerektirir: lonca listesi, yeni lonca, davetle katıl, profil
      lonca/[id]/(tabs)/    Özet · Üyeler · Takvim · Lonca sekmeleri
      lonca/[id]/…          üye, karakter, etkinlik, davetler, ayarlar
    davet/[code].tsx        lonca://davet/<kod> bağlantısı
    sifre-yenile.tsx        şifre sıfırlama dönüşü
    auth-callback.tsx       Discord girişi dönüşü
  features/<alan>/          auth, guilds, members, events, invites, games, notifications, updates
    queries.ts              okuma sorguları
    components.tsx          alana özel bileşenler
  components/ui/            Düğme, alanlar, kart, rozet… (tema: src/lib/theme.ts)
  lib/                      supabase istemcisi, rpc yardımcısı, form/sorgu kancaları, tarih
supabase/
  migrations/               şema → güvenlik → API
  templates.sql, kurulum.sql  üretilir (npm run db:templates)
web/                        GitHub Pages: indirme, davet ve şifre sayfaları, F-Droid deposu
fdroid/metadata/            F-Droid'de görünen uygulama bilgileri
plugins/                    Expo config plugin: APK imzası, çökme raporu
tests/  unit/ db/ e2e/      saf fonksiyonlar · gerçek Supabase API'si · telefon boyutunda uçtan uca
```

## 4. Önemli kararlar

1. **Ayrı sunucu yok, Supabase.** Ücretsiz katman yeter; yayınlanacak ya da bakımı yapılacak bir
   sunucu kalmaz. APK doğrudan Supabase'e bağlanır.
2. **Yazmalar veritabanı fonksiyonlarında.** RLS ile satır bazlı yazma kuralı yazmak karmaşık ve
   hataya açık; bunun yerine istemci yalnızca okur, her işlem tek bir SQL fonksiyonudur. Aynı kurallar
   ileride Discord botu veya bir web paneli için de geçerli olur.
3. **Expo + CNG.** `android/` klasörü depoda tutulmaz, `expo prebuild` ile üretilir; imza bir config
   plugin'iyle eklenir. Sürüm yükseltmek native dosyalarla uğraşmayı gerektirmez.
4. **Üyelik ≠ karakter.** Rol üyeliğe, sınıf/level karaktere ait. Alt karakterler desteklenir;
   etkinliğe hangi karakterle gelindiği kaydedilir.
5. **Hesapsız üyeler.** Lider, uygulamayı kullanmayan oyuncuyu da listeye ekler; o kişi sonradan ona
   özel davet koduyla katılınca kayıt hesabına bağlanır, karakterleri ve katılımları korunur.
6. **Zamanlar UTC saklanır**, lonca saat dilimiyle gösterilir (Hermes'te `Intl` eksikleri yüzünden
   tarih yardımcıları elle yazıldı).
7. **Şablon lonca kurulduktan sonra değişmez.** Sınıflar şablona bağlı; oyun değiştirmek bütün
   karakterleri geçersiz kılar. Yeni oyun = yeni lonca.
8. **Testler gerçek API'ye karşı.** Veritabanı testleri yerel Supabase'e supabase-js ile, uygulamanın
   kullandığı yoldan gider; uçtan uca test aynı ekranların web derlemesini telefon boyutunda gezer.
