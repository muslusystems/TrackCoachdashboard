import { NextRequest, NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";

// Kayan oturum: giriş yapmış koç uygulamayı kullandıkça oturum süresi uzar,
// böylece düzenli kullanan biri bir daha giriş yapmak zorunda kalmaz.
const COOKIE = "trackcoach_session";
const DAYS = 90;
const RENEW_AFTER_SECONDS = 24 * 60 * 60; // günde en fazla bir kez yenile

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  try {
    const token = req.cookies.get(COOKIE)?.value;
    if (!token) return res;
    const secret = new TextEncoder().encode(process.env.SESSION_SECRET || "dev-secret-change-me");
    const { payload } = await jwtVerify(token, secret);
    const iat = typeof payload.iat === "number" ? payload.iat : 0;
    if (Date.now() / 1000 - iat < RENEW_AFTER_SECONDS) return res;

    const { exp: _exp, iat: _iat, ...claims } = payload;
    const fresh = await new SignJWT(claims)
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(`${DAYS}d`)
      .sign(secret);
    res.cookies.set(COOKIE, fresh, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * DAYS,
    });
  } catch {
    // Geçersiz ya da süresi dolmuş çerez: dokunma, sayfa kendi kontrolünü yapar
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/|icons/|sw.js|manifest|favicon|icon.png|apple-icon.png).*)"],
};
