/**
 * Digital Asset Links: Android uygulamasının (TWA) bu siteye ait olduğunu kanıtlar. Doğrulama
 * başarılı olursa uygulama adres çubuğu olmadan tam ekran açılır.
 * ANDROID_CERT_SHA256: imzalama anahtarının SHA-256 parmak izi (virgülle birden fazla olabilir).
 */
import { connection } from "next/server";

export async function GET() {
  await connection();
  const packageName = process.env.ANDROID_PACKAGE_NAME ?? "com.loncaonline.app";
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((f) => f.trim().toUpperCase())
    .filter(Boolean);

  const body = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
        },
      ]
    : [];
  return Response.json(body, { headers: { "Cache-Control": "public, max-age=3600" } });
}
