import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * MVP'nin ana akışı, mobil görünümde, iki ayrı kullanıcıyla:
 * kayıt → lonca kur → karakter → davet → ikinci üye katılır → etkinlik → katılım.
 */
const stamp = Date.now().toString(36);
const leader = { name: "Lider", email: `lider-${stamp}@test.local`, password: "guclu-sifre-123" };
const member = { name: "Uye", email: `uye-${stamp}@test.local`, password: "guclu-sifre-456" };

async function register(page: Page, user: typeof leader) {
  await page.getByLabel("Kullanıcı adı", { exact: true }).fill(user.name);
  await page.getByLabel("E-posta", { exact: true }).fill(user.email);
  await page.getByLabel("Şifre", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
}

async function fillCharacter(scope: Page | Locator, name: string, className: string, level: string) {
  await scope.getByLabel("Oyun içi isim", { exact: true }).fill(name);
  await scope.getByLabel("Sınıf", { exact: true }).selectOption({ label: className });
  await scope.getByLabel("Level", { exact: true }).fill(level);
}

test("lonca kurma, davet, etkinlik ve katılım", async ({ browser }) => {
  const leaderPage = await (await browser.newContext()).newPage();

  // Korunan sayfa girişe yönlendirir.
  await leaderPage.goto("/loncalar");
  await expect(leaderPage).toHaveURL(/\/giris\?next=%2Floncalar/);

  // Kayıt + lonca kur
  await leaderPage.goto("/kayit");
  await register(leaderPage, leader);
  await expect(leaderPage.getByRole("heading", { name: "Loncalarım" })).toBeVisible();
  await leaderPage.getByRole("link", { name: "+ Lonca kur" }).click();
  await leaderPage.getByText("Knight Online").click();
  await leaderPage.getByLabel("Lonca adı", { exact: true }).fill("Ölümsüz Şövalyeler");
  await leaderPage.getByLabel("Sunucu", { exact: true }).fill("Zero");
  await leaderPage.getByRole("button", { name: "Loncayı oluştur" }).click();
  await expect(leaderPage).toHaveURL(/\/lonca\/olumsuz-sovalyeler\/uyeler\?hosgeldin=1/);
  await expect(leaderPage.getByText("Loncan hazır!")).toBeVisible();

  // Karakter: level şablon sınırı (KO: 83) sunucuda da doğrulanır
  await leaderPage.getByRole("link", { name: "Karakterimi ekle" }).click();
  await fillCharacter(leaderPage, "KaraSovalye", "Warrior", "83");
  await leaderPage.getByLabel("Irk", { exact: true }).selectOption({ label: "Karus" });
  await leaderPage.getByRole("button", { name: "Karakteri ekle" }).click();
  // İlk karakter otomatik ana karakter olur ve listede görünür
  await expect(leaderPage.getByText("KaraSovalye").first()).toBeVisible();
  await expect(leaderPage.getByText("Ana", { exact: true })).toBeVisible();

  // Davet linki
  await leaderPage.goto("/lonca/olumsuz-sovalyeler/uyeler/davet");
  await leaderPage.getByRole("button", { name: "Davet linki oluştur" }).click();
  const inviteText = await leaderPage.getByText(/^\/davet\/[a-z0-9]+/).first().textContent();
  const invitePath = inviteText!.match(/\/davet\/[a-z0-9]+/)![0];

  // İkinci kullanıcı davetle katılır
  const memberPage = await (await browser.newContext()).newPage();
  await memberPage.goto(invitePath);
  await expect(memberPage.getByRole("heading", { name: "Ölümsüz Şövalyeler" })).toBeVisible();
  await memberPage.getByRole("link", { name: "Kayıt ol ve katıl" }).click();
  await register(memberPage, member);
  await expect(memberPage).toHaveURL(new RegExp(invitePath));
  await memberPage.getByRole("button", { name: "Loncaya katıl" }).click();
  await expect(memberPage).toHaveURL(/\/lonca\/olumsuz-sovalyeler\/uyeler\?hosgeldin=1/);

  await memberPage.getByRole("link", { name: "Karakterimi ekle" }).click();
  await fillCharacter(memberPage, "karasovalye", "Priest", "70");
  await memberPage.getByRole("button", { name: "Karakteri ekle" }).click();
  await expect(memberPage.getByText("Bu isimde bir karakter loncada zaten kayıtlı.")).toBeVisible();
  await memberPage.getByLabel("Oyun içi isim", { exact: true }).fill("BeyazRahip");
  await memberPage.getByRole("button", { name: "Karakteri ekle" }).click();
  await expect(memberPage.getByText("BeyazRahip").first()).toBeVisible();
  const memberProfileUrl = memberPage.url();

  // Üye etkinlik oluşturamaz
  await memberPage.goto("/lonca/olumsuz-sovalyeler/etkinlikler");
  await expect(memberPage.getByRole("link", { name: "+ Etkinlik" })).toHaveCount(0);

  // Lider etkinlik oluşturur (kontenjan 2, min level 75)
  await leaderPage.goto("/lonca/olumsuz-sovalyeler/etkinlikler/yeni");
  // Oyuna özel hazır etkinlik seçilince başlık ve tür otomatik dolar
  await leaderPage.getByLabel("Oyun etkinliği", { exact: true }).selectOption({ label: "Castle Siege War (CSW)" });
  await expect(leaderPage.getByLabel("Başlık", { exact: true })).toHaveValue("Castle Siege War (CSW)");
  await expect(leaderPage.getByLabel("Tür", { exact: true })).toHaveValue("pvp");
  await leaderPage.getByLabel("Başlık", { exact: true }).fill("Cuma CSW");
  await leaderPage.getByLabel("Min. level", { exact: true }).fill("75");
  await leaderPage.getByLabel("Kontenjan", { exact: true }).fill("2");
  await leaderPage.getByRole("button", { name: "Etkinliği oluştur" }).click();
  await expect(leaderPage.getByRole("heading", { name: "Cuma CSW" })).toBeVisible();
  await leaderPage.getByRole("button", { name: "Katılıyorum" }).click();
  await expect(leaderPage.getByRole("button", { name: "Katılıyorum" })).toHaveAttribute("aria-pressed", "true");
  const eventUrl = leaderPage.url();

  // Üye: level 70 < 75 → katılamaz; "belki" diyebilir
  await memberPage.goto(eventUrl);
  await memberPage.getByRole("button", { name: "Katılıyorum" }).click();
  await expect(memberPage.getByText(/en az 75 level/)).toBeVisible();
  await memberPage.getByRole("button", { name: "Belki" }).click();
  await expect(memberPage.getByRole("button", { name: "Belki" })).toHaveAttribute("aria-pressed", "true");

  // Alt karakter: level 80 Rogue ekler ve onunla katılır
  await memberPage.goto(memberProfileUrl);
  const altForm = memberPage.locator("details", { hasText: "+ Alt karakter ekle" });
  await altForm.getByText("+ Alt karakter ekle").click();
  await fillCharacter(altForm, "GolgeOkcu", "Rogue (Okçu)", "80");
  await altForm.getByRole("button", { name: "Karakteri ekle" }).click();
  await expect(memberPage.getByText("GolgeOkcu").first()).toBeVisible();
  await expect(memberPage.getByText("Alt", { exact: true })).toBeVisible();

  await memberPage.goto(eventUrl);
  await memberPage.getByLabel("Hangi karakterle?").selectOption({ label: "GolgeOkcu · Rogue (Okçu) · Lv 80" });
  await memberPage.getByRole("button", { name: "Katılıyorum" }).click();
  await expect(memberPage.getByRole("button", { name: "Katılıyorum" })).toHaveAttribute("aria-pressed", "true");

  // Lider tarafında liste güncel: alt karakterle katıldı
  await leaderPage.reload();
  await expect(leaderPage.getByRole("heading", { name: /^Katılıyorum/ })).toContainText("2");
  await expect(leaderPage.getByText("GolgeOkcu")).toBeVisible();

  // Takvimde görünür
  await memberPage.goto("/lonca/olumsuz-sovalyeler/etkinlikler");
  await expect(memberPage.getByText("Cuma CSW")).toBeVisible();
  await expect(memberPage.getByText("Sen: Katılıyorum")).toBeVisible();
  await memberPage.goto("/lonca/olumsuz-sovalyeler/uyeler");
  await expect(memberPage.getByText("+1 alt")).toBeVisible();

  // Üye olmayan biri loncayı göremez
  const outsider = await (await browser.newContext()).newPage();
  await outsider.goto("/kayit");
  await register(outsider, { name: "Yabanci", email: `yabanci-${stamp}@test.local`, password: "guclu-sifre-789" });
  await expect(outsider.getByRole("heading", { name: "Loncalarım" })).toBeVisible();
  await outsider.goto("/lonca/olumsuz-sovalyeler/uyeler");
  await expect(outsider.getByText("Sayfa bulunamadı")).toBeVisible();
});
