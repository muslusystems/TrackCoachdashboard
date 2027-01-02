import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createSession } from "@/lib/session";
import { verifyPassword, tooMany } from "@/lib/password";

export const dynamic = "force-dynamic";

// E-posta + şifre ile koç girişi.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const password = String(b.password || "").slice(0, 100);
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  if (!email || !password) return NextResponse.json({ error: "E-posta ve şifre gerekli." }, { status: 400 });
  if (tooMany("koc-giris:" + email, 8, 15 * 60 * 1000) || tooMany("koc-giris-ip:" + ip, 30, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Çok fazla deneme. 15 dakika sonra tekrar dene." }, { status: 429 });
  }

  const { data: coach } = await supabaseAdmin
    .from("coaches").select("id, name, telegram_id, password_hash").ilike("email", email).limit(1).maybeSingle();

  if (!coach || !verifyPassword(password, (coach as any).password_hash)) {
    const { data: reg } = await supabaseAdmin
      .from("coach_registrations").select("password_hash").ilike("email", email).limit(1).maybeSingle();
    if (reg && verifyPassword(password, (reg as any).password_hash)) {
      return NextResponse.json({ error: "Başvurun yönetici onayını bekliyor. Onaylanınca giriş yapabilirsin.", pending: true }, { status: 403 });
    }
    return NextResponse.json({ error: "E-posta ya da şifre hatalı." }, { status: 401 });
  }

  const c = coach as any;
  await createSession({ coachId: c.id, telegramId: c.telegram_id ? String(c.telegram_id) : "", name: c.name || "Koç" });
  return NextResponse.json({ ok: true });
}
