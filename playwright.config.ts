import { defineConfig, devices } from "@playwright/test";

/**
 * Uçtan uca test: uygulamanın web derlemesi (npx expo export -p web) yerel Supabase'e karşı
 * Android telefon boyutunda çalıştırılır. Önce: `npx supabase start` ve `npm run build:web`.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:8082",
    ...devices["Pixel 7"],
    trace: "off",
    screenshot: "only-on-failure",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: {
    command: "node tests/e2e/serve.mjs",
    env: { PORT: "8082" },
    url: "http://localhost:8082",
    reuseExistingServer: !process.env.CI,
  },
});
