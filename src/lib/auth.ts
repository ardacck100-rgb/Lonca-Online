/**
 * Better Auth yapılandırması. Tembel oluşturulur: env yalnızca ilk istekte okunur.
 * Giriş yöntemleri: e-posta + şifre (her zaman) ve Discord (anahtarlar tanımlıysa).
 */
import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { env, isDiscordEnabled } from "./env";

function createAuth() {
  const e = env();
  return betterAuth({
    secret: e.BETTER_AUTH_SECRET,
    baseURL: e.BETTER_AUTH_URL,
    database: drizzleAdapter(getDb(), { provider: "pg", schema, usePlural: true }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    socialProviders: isDiscordEnabled()
      ? { discord: { clientId: e.DISCORD_CLIENT_ID!, clientSecret: e.DISCORD_CLIENT_SECRET! } }
      : {},
    account: {
      // Aynı e-postayla önce şifreyle sonra Discord'la gelen kullanıcı tek hesapta birleşir.
      accountLinking: { enabled: true, trustedProviders: ["discord"] },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    rateLimit: { enabled: true, window: 60, max: 30 },
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { __loncaAuth?: Auth };

export function getAuth(): Auth {
  globalForAuth.__loncaAuth ??= createAuth();
  return globalForAuth.__loncaAuth;
}
