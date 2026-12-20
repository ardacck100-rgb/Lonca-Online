# Lonca Online

MMORPG loncaları ve arkadaş grupları için Android uygulaması: üyeler, karakterler, etkinlik takvimi
ve katılım. Oyundan bağımsızdır; Knight Online, Rise Online ve Metin2 şablonlarıyla gelir, yeni oyun
tek dosyayla eklenir.

**Özellikler**

- E-posta ya da Discord ile giriş, e-postayla şifre sıfırlama, hesap silme
- Lonca kurma; WhatsApp/Discord'da tıklanabilir davet bağlantısı ya da kodla katılma; lider / yardımcı / üye rolleri
- Üye listesi: oyun içi ad, sınıf, level, alt karakterler; uygulamayı kullanmayan üyeyi elle ekleme
- Oyuna göre sınıf listesi, level aralığı, ırk/krallık gibi ek alanlar
- Etkinlik takvimi: oyuna özel hazır etkinlikler (CSW, Juraid, Lonca Savaşı…), haftalık tekrar,
  Katılıyorum / Belki / Yokum, kontenjan ve minimum level
- Bildirimler: etkinlikten önce hatırlatma ve yeni etkinlik haberi (sunucusuz, telefonda zamanlanır)
- Yeni sürüm çıkınca uygulama içinden haber ve tek dokunuşla indirme

Teknoloji: Expo (React Native, TypeScript) · Supabase (PostgreSQL, Auth, RLS); ayrı bir arka uç kodu yok.
Ayrıntılar: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Nasıl kullanılır

1. Son sürümün APK dosyasını **[indirme sayfasından](https://ardacck100-rgb.github.io/lonca-online-releases/)**
   ya da **[Releases](https://github.com/ardacck100-rgb/lonca-online-releases/releases/latest)** sayfasından telefona indir.
2. Dosyayı aç → "bilinmeyen kaynaklardan yüklemeye izin ver" → **Yükle**.
3. Uygulamada **Kayıt ol** → **Lonca kur** ya da lider sana kod gönderdiyse **Davet koduyla katıl**.

Başka bir şey kurman gerekmez; hesabın ve lonca verilerin uygulamanın sunucusunda tutulur.

---

## Geliştirme

Uygulamanın sunucusunu (Supabase) ve APK üretimini sıfırdan kurmak isteyen geliştiriciler için:
[docs/YAYINLAMA.md](docs/YAYINLAMA.md).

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

`web/` klasörü GitHub Pages'te yayınlanan küçük sitedir: indirme sayfası, davet bağlantıları
(`/davet/?k=KOD`) ve şifre sıfırlama yönlendirmesi (`/sifre/`). Bu depo gizli olduğu için site ve APK'lar
herkese açık [lonca-online-releases](https://github.com/ardacck100-rgb/lonca-online-releases) deposunda durur.
`web/` değişince: `npm run publish:web`.

Yerel APK: `npx expo prebuild -p android` ve `cd android && ./gradlew assembleRelease`
(JDK 17 ve Android SDK gerekir; imza için `ANDROID_KEYSTORE_*` ortam değişkenleri).

### Yeni oyun eklemek

1. `src/features/games/templates/` içine `yeni-oyun.ts` ekle (diğerlerini örnek al) ve `index.ts`'e kaydet.
2. `npm run db:templates` → değişen SQL dosyalarını commit et.
3. `main`'e gönderince iş akışı şablonu Supabase'e yazar; uygulama güncellemesi gerekmez.

### Veritabanı değişikliği

`npx supabase migration new <ad>` → SQL'i yaz → `npm run db:reset` ile dene → `npm run db:templates`
(kurulum.sql güncellenir) → `npm run db:types`.
