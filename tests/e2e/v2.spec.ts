import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * v0.2 akışları: tekrarlayan etkinlik ve seri silme, https davet bağlantısı, şifre sıfırlama
 * (yerel Supabase'in e-posta sunucusu Mailpit üzerinden), hesap silme.
 */
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const uid = () => Math.random().toString(36).slice(2, 8);
const active = (page: Page, l: Locator) => l.filter({ visible: true }).and(page.locator(":not([inert] *)"));
const label = (page: Page, text: string) => active(page, page.getByLabel(text, { exact: true }));
const button = (page: Page, name: string | RegExp) =>
  active(page, page.getByRole("button", { name, exact: typeof name === "string" }));
const text = (page: Page, t: string | RegExp) => active(page, page.getByText(t, { exact: typeof t === "string" }));

async function register(page: Page, name: string) {
  const email = `${name.toLowerCase()}-${uid()}@test.local`;
  await page.goto("/");
  await expect(page).toHaveURL(/giris/);
  await text(page, "Kayıt ol").click();
  await label(page, "Kullanıcı adı").fill(name);
  await label(page, "E-posta").fill(email);
  await label(page, "Şifre").fill("parola-123456");
  await button(page, "Kayıt ol").click();
  await expect(text(page, "Henüz bir loncan yok")).toBeVisible();
  return email;
}

async function choose(page: Page, field: string, option: string) {
  await button(page, field).click();
  const escaped = option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await active(page, page.getByRole("dialog")).getByRole("button", { name: new RegExp(`^${escaped}`) }).first().click();
}

async function createGuild(page: Page, name: string) {
  await button(page, "Lonca kur").click();
  await choose(page, "Oyun", "Metin2");
  await label(page, "Lonca adı").fill(name);
  await button(page, "Loncayı kur").click();
  await expect(text(page, /Metin2 · 1 üye/)).toBeVisible();
  // Web'deki yığın geçişi (replace) ile hemen ardından gelen sekme dokunuşu çakışınca eski ekranın
  // örtüsü takılı kalabiliyor (yalnızca web test derlemesinde). Sayfayı yenileyip temiz başla.
  await page.reload();
  await expect(text(page, /Metin2 · 1 üye/)).toBeVisible();
}

/** Ekran geçişi bitene kadar: önceki ekrandaki alan artık görünür/etkin değil. */
async function gone(page: Page, fieldLabel: string) {
  await expect(label(page, fieldLabel)).toHaveCount(0);
}

async function tab(page: Page, name: string) {
  await active(page, page.getByRole("tab", { name })).click();
}

test("haftalık etkinlik serisi oluşur, 'bu ve sonrakiler' silinir; davet https bağlantısıyla paylaşılır", async ({ page }) => {
  await register(page, "SeriLider");
  await createGuild(page, "Haftalık Lonca");

  await tab(page, "Takvim");
  await page.waitForTimeout(1000); // sekme geçiş animasyonu (web) bitsin
  await button(page, "Etkinlik oluştur").click();
  await label(page, "Başlık").fill("Haftalık Meley");
  await button(page, /^Yarın/).click();
  await choose(page, "Tekrar", "Her hafta, 4 hafta boyunca");
  await button(page, "4 etkinlik oluştur").click();
  await expect(text(page, "Haftalık").first()).toBeVisible();
  await page.goBack();
  await expect(text(page, "Haftalık Meley")).toHaveCount(4);

  // İkinci tekrarı aç → "Bunu ve sonrakileri" sil → ilk tekrar kalır.
  await text(page, "Haftalık Meley").nth(1).click();
  page.on("dialog", (d) => (d.message().includes("Bunu ve sonrakileri") ? d.accept() : d.dismiss()));
  await button(page, "Sil").click();
  await expect(text(page, "Haftalık Meley")).toHaveCount(1);

  // Davet metni tıklanabilir https bağlantısı içerir.
  await tab(page, "Lonca");
  await text(page, "Davetler").click();
  await button(page, "Davet oluştur ve paylaş").click();
  await expect(text(page, "Davet metni panoya kopyalandı.")).toBeVisible();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toMatch(/https:\/\/[^\s]+\/davet\/\?k=[a-z0-9]{8}/);
});

test("şifre e-postadaki bağlantıyla yenilenir", async ({ page, request }) => {
  const email = await register(page, "Unutkan");
  await active(page, page.getByLabel("Profil", { exact: true })).click();
  await button(page, "Çıkış yap").click();

  await text(page, "Şifremi unuttum").click();
  await expect(text(page, /Hesabının e-posta adresini yaz/)).toBeVisible();
  await gone(page, "Şifre");
  await label(page, "E-posta").fill(email);
  await button(page, "Bağlantı gönder").click();
  await expect(text(page, /Bağlantı gönderildi/)).toBeVisible();

  // E-postadaki bağlantı Supabase'e gider, Supabase kodu web sayfasına (web/sifre) yönlendirir;
  // sayfa kodu uygulamaya verir. Burada yönlendirmedeki kodu alıp uygulamayı doğrudan açıyoruz.
  let link: string | undefined;
  await expect
    .poll(async () => {
      const search = await (await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
      const id = search.messages?.[0]?.ID;
      if (!id) return null;
      const msg = await (await request.get(`${MAILPIT}/api/v1/message/${id}`)).json();
      link = /https?:\/\/\S+\/auth\/v1\/verify\?[^\s)"]+/.exec(msg.Text)?.[0]?.replace(/&amp;/g, "&");
      return link ?? null;
    })
    .not.toBeNull();
  const verify = await request.get(link!, { maxRedirects: 0 });
  const location = new URL(verify.headers()["location"]!);
  expect(location.pathname).toMatch(/\/sifre\/$/);
  const code = location.searchParams.get("code");
  expect(code).toBeTruthy();

  await page.goto(`/sifre-yenile?code=${code}`);
  await label(page, "Yeni şifre").fill("yeni-parola-789");
  await label(page, "Yeni şifre (tekrar)").fill("yeni-parola-789");
  await button(page, "Şifreyi kaydet").click();
  await expect(text(page, "Henüz bir loncan yok")).toBeVisible();

  // Eski şifre artık çalışmaz, yenisi çalışır.
  await active(page, page.getByLabel("Profil", { exact: true })).click();
  await button(page, "Çıkış yap").click();
  await label(page, "E-posta").fill(email);
  await label(page, "Şifre").fill("parola-123456");
  await button(page, "Giriş yap").click();
  await expect(text(page, "E-posta ya da şifre hatalı.")).toBeVisible();
  await label(page, "Şifre").fill("yeni-parola-789");
  await button(page, "Giriş yap").click();
  await expect(text(page, "Henüz bir loncan yok")).toBeVisible();
});

test("hesap silinir; aynı bilgilerle tekrar giriş yapılamaz", async ({ page }) => {
  const email = await register(page, "Giden");
  await createGuild(page, "Tek Kişilik");
  await page.goto("/");
  await active(page, page.getByLabel("Profil", { exact: true })).click();
  await expect(text(page, /^Lonca Online \d+\.\d+\.\d+$/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await button(page, "Hesabımı sil").click();
  await expect(page).toHaveURL(/giris/);
  await label(page, "E-posta").fill(email);
  await label(page, "Şifre").fill("parola-123456");
  await button(page, "Giriş yap").click();
  await expect(text(page, "E-posta ya da şifre hatalı.")).toBeVisible();
});
