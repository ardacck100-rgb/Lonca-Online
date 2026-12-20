import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://postgres@localhost:5432/lonca_e2e";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "off", locale: "tr-TR", timezoneId: "Europe/Istanbul" },
  projects: [{ name: "mobil", use: { ...devices["Pixel 7"] } }],
  webServer: {
    // Önce temiz bir e2e veritabanı kurulur, sonra üretim derlemesi başlatılır.
    command: `npx tsx scripts/reset-e2e-db.ts && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL,
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-e2e",
    },
  },
});
