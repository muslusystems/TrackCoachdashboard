import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createStudentSession } from "@/lib/session";
import { verifyPassword, tooMany } from "@/lib/password";

export const dynamic = "force-dynamic";

// E-posta + şifre ile öğrenci girişi.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const password = String(b.password || "").slice(0, 100);
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  if (!email || !password) return NextResponse.json({ error: "E-posta ve şifre gerekli." }, { status: 400 });
  if (tooMany("giris:" + email, 8, 15 * 60 * 1000) || tooMany("giris-ip:" + ip, 30, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Çok fazla deneme. 15 dakika sonra tekrar dene." }, { status: 429 });
  }

  const { data: stu } = await supabaseAdmin
    .from("students")
    .select("id, name_surname, coach_id, password_hash, telegram_id")
    .ilike("email", email)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  if (!stu || !stu.coach_id || !verifyPassword(password, stu.password_hash)) {
    // Onay bekleyen kayıt mı? Şifre doğruysa durumu söyle.
    const { data: reg } = await supabaseAdmin
      .from("student_registrations").select("password_hash").ilike("email", email).limit(1).maybeSingle();
    if (reg && verifyPassword(password, (reg as any).password_hash)) {
      return NextResponse.json({ error: "Kaydın koçunun onayını bekliyor. Onaylanınca giriş yapabilirsin.", pending: true }, { status: 403 });
    }
    return NextResponse.json({ error: "E-posta ya da şifre hatalı." }, { status: 401 });
  }

  await createStudentSession({
    studentId: stu.id,
    coachId: stu.coach_id,
    telegramId: stu.telegram_id ? String(stu.telegram_id) : "",
    name: stu.name_surname || "Öğrenci",
  });
  return NextResponse.json({ ok: true });
}
