/**
 * İyimser oturum kontrolü: oturum çerezi yoksa korunan sayfalardan girişe yönlendirir.
 * Bu sadece hızlı bir ön eleme; asıl yetki kontrolü sunucuda (DAL + Server Action) yapılır.
 */
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/giris", request.url);
  url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/loncalar/:path*", "/lonca/:path*"],
};
