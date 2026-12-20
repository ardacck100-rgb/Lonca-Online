import { expect, test, type Locator, type Page } from "@playwright/test";

/** SHOTS=klasör verilirse önemli ekranların görüntüsünü alır (README/inceleme için). */
async function shot(page: Page, name: string) {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
}

const uid = () => Math.random().toString(36).slice(2, 8);

// Önceki ekranlar ve diğer sekmeler DOM'da kalır (gizli ya da `inert`); hep ekrandaki öğeyle çalış.
const active = (page: Page, l: Locator) => l.filter({ visible: true }).and(page.locator(":not([inert] *)"));
const label = (page: Page, text: string) => active(page, page.getByLabel(text, { exact: true }));
const button = (page: Page, name: string | RegExp) =>
  active(page, page.getByRole("button", { name, exact: typeof name === "string" }));
const radio = (page: Page, name: string) => active(page, page.getByRole("radio", { name, exact: true }));
const text = (page: Page, t: string | RegExp) => active(page, page.getByText(t, { exact: typeof t === "string" }));

async function register(page: Page, name: string) {
  await page.goto("/");
  await expect(page).toHaveURL(/giris/);
  await text(page, "Kayıt ol").click();
  await label(page, "Kullanıcı adı").fill(name);
  await label(page, "E-posta").fill(`${name.toLowerCase()}-${uid()}@test.local`);
  await label(page, "Şifre").fill("parola-123456");
  await button(page, "Kayıt ol").click();
}

/** SelectField: alana dokun, listeden seç. */
async function choose(page: Page, field: string, option: string) {
  await button(page, field).click();
  const escaped = option.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await active(page, page.getByRole("dialog")).getByRole("button", { name: new RegExp(`^${escaped}`) }).first().click();
}

async function tab(page: Page, name: string) {
  await active(page, page.getByRole("tab", { name })).click();
}

test("lider lonca kurar, üye davetle katılır, etkinlik ve katılım çalışır", async ({ browser }) => {
  const leader = await (await browser.newContext()).newPage();
  const member = await (await browser.newContext()).newPage();

  // --- Lider: kayıt + lonca ---
  await register(leader, "Lider");
  await expect(text(leader, "Henüz bir loncan yok")).toBeVisible();
  await button(leader, "Lonca kur").click();
  await choose(leader, "Oyun", "Knight Online");
  await expect(text(leader, /Sınıflar: Warrior/)).toBeVisible();
  await label(leader, "Lonca adı").fill("Ölümsüz Şövalyeler");
  await label(leader, "Sunucu (isteğe bağlı)").fill("Zero");
  await button(leader, "Loncayı kur").click();
  await expect(text(leader, "Knight Online · Zero · 1 üye")).toBeVisible();
  const guildUrl = leader.url();

  // --- Lider: karakter ---
  await button(leader, "Karakterini ekle").click();
  await label(leader, "Oyun içi isim").fill("KaraSovalye");
  await choose(leader, "Sınıf", "Warrior");
  await label(leader, "Level").fill("84");
  await choose(leader, "Irk (isteğe bağlı)", "Karus");
  await button(leader, "Karakteri ekle").click();
  await expect(text(leader, "Level 1-83 arası olmalı.")).toBeVisible();
  await expect(label(leader, "Oyun içi isim")).toHaveValue("KaraSovalye"); // girdi korunur
  await label(leader, "Level").fill("83");
  await button(leader, "Karakteri ekle").click();
  await expect(text(leader, "KaraSovalye")).toBeVisible();

  // --- Lider: davet ---
  await tab(leader, "Lonca");
  await text(leader, "Davetler").click();
  await button(leader, "Davet oluştur ve paylaş").click();
  await expect(text(leader, "Davet metni panoya kopyalandı.")).toBeVisible();
  const code = (await text(leader, /^[A-Z0-9]{8}$/).first().textContent())!;
  await leader.goBack();

  // --- Üye: kayıt + katılım ---
  await register(member, "Uye");
  await button(member, "Davet koduyla katıl").click();
  await label(member, "Davet kodu").fill(`Kod: ${code}`);
  await button(member, "Daveti göster").click();
  await expect(text(member, "Ölümsüz Şövalyeler")).toBeVisible();
  await button(member, "Loncaya katıl").click();
  await expect(text(member, "Knight Online · Zero · 2 üye")).toBeVisible();

  // Aynı isimde karakter reddedilir; sonra kendi karakteri.
  await button(member, "Karakterini ekle").click();
  await label(member, "Oyun içi isim").fill("karasovalye");
  await choose(member, "Sınıf", "Priest");
  await label(member, "Level").fill("70");
  await button(member, "Karakteri ekle").click();
  await expect(text(member, "Bu loncada bu isimde bir karakter zaten var.")).toBeVisible();
  await label(member, "Oyun içi isim").fill("BeyazRahip");
  await button(member, "Karakteri ekle").click();
  await expect(text(member, "BeyazRahip")).toBeVisible();

  // Üye etkinlik oluşturamaz.
  await tab(member, "Takvim");
  await expect(text(member, "Yaklaşan etkinlik yok")).toBeVisible();
  await expect(button(member, "Etkinlik oluştur")).toHaveCount(0);

  // --- Lider: hazır etkinlikten etkinlik ---
  await tab(leader, "Takvim");
  await button(leader, "Etkinlik oluştur").click();
  await choose(leader, "Knight Online etkinliği", "Castle Siege War (CSW)");
  await expect(label(leader, "Başlık")).toHaveValue("Castle Siege War (CSW)");
  await label(leader, "Başlık").fill("Cuma CSW");
  await button(leader, /^Yarın/).click();
  await choose(leader, "Saat", "21");
  await choose(leader, "Dakika", "30");
  await label(leader, "Minimum level (isteğe bağlı)").fill("75");
  await label(leader, "Kontenjan (isteğe bağlı)").fill("2");
  await button(leader, "Etkinliği oluştur").click();
  await expect(text(leader, "Cuma CSW").first()).toBeVisible();
  await expect(text(leader, /21:30 – 22:30/)).toBeVisible();
  await radio(leader, "Katılıyorum").click();
  await expect(text(leader, "Katılıyorum (1)")).toBeVisible();

  // --- Üye: level şartı, Belki, alt karakterle katılım ---
  await member.reload();
  await tab(member, "Takvim");
  await text(member, "Cuma CSW").click();
  await radio(member, "Katılıyorum").click();
  await expect(text(member, "Bu etkinlik için en az 75 level gerekli.")).toBeVisible();
  await radio(member, "Belki").click();
  await expect(text(member, "Belki (1)")).toBeVisible();

  await member.goBack();
  await tab(member, "Lonca");
  await text(member, "Karakterlerim").click();
  await button(member, "Alt karakter ekle").click();
  await label(member, "Oyun içi isim").fill("GolgeOkcu");
  await choose(member, "Sınıf", "Rogue (Okçu)");
  await label(member, "Level").fill("80");
  await button(member, "Karakteri ekle").click();
  await expect(text(member, "Karakterler (2)")).toBeVisible();

  await member.goBack();
  await tab(member, "Takvim");
  await text(member, "Cuma CSW").click();
  await choose(member, "Hangi karakterle?", "GolgeOkcu · Rogue (Okçu) · Lv 80");
  await radio(member, "Katılıyorum").click();
  await expect(text(member, "Katılıyorum (2)")).toBeVisible();

  // --- Lider: katılımcılar ve hesapsız üye ---
  await leader.reload();
  await expect(text(leader, "Katılıyorum (2)")).toBeVisible();
  await expect(text(leader, "GolgeOkcu")).toBeVisible();
  await shot(leader, "etkinlik");

  await leader.goto(guildUrl);
  await tab(leader, "Üyeler");
  await expect(text(leader, "+1 alt")).toBeVisible();
  await button(leader, "Hesapsız üye ekle").click();
  await label(leader, "İsim").fill("Ahmet");
  await button(leader, "Ekle ve karakter gir").click();
  await label(leader, "Oyun içi isim").fill("AhmetKO");
  await choose(leader, "Sınıf", "Mage");
  await label(leader, "Level").fill("60");
  await button(leader, "Karakteri ekle").click();
  await expect(text(leader, "AhmetKO")).toBeVisible();
  await expect(text(leader, "Hesapsız")).toBeVisible();
  await expect(text(leader, "+1 alt")).toBeVisible();
  await shot(leader, "uyeler");
  await tab(leader, "Özet");
  await shot(leader, "ozet");
  await tab(leader, "Takvim");
  await shot(leader, "takvim");

  // --- Dışarıdan biri loncayı göremez ---
  const outsider = await (await browser.newContext()).newPage();
  await register(outsider, "Yabanci");
  await expect(text(outsider, "Henüz bir loncan yok")).toBeVisible();
  await outsider.goto(guildUrl);
  await expect(text(outsider, "Lonca bulunamadı")).toBeVisible();

  // Sonraki testler aynı tarayıcıyı kullanır: açık kalan oturumlar onları yavaşlatmasın.
  await Promise.all([leader, member, outsider].map((p) => p.context().close()));
});
