import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import { hashPassword, EMAIL_RE, validPassword } from "@/lib/password";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getStudentSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { data } = await supabaseAdmin.from("students").select("email, password_hash").eq("id", s.studentId).maybeSingle();
  return NextResponse.json({ email: (data as any)?.email || "", hasPassword: !!(data as any)?.password_hash });
}

// Mevcut (ör. Telegram'lı) öğrenci e-posta + şifre belirleyip ikinci giriş yolunu açar.
export async function POST(req: Request) {
  const s = await getStudentSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const password = String(b.password || "");
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Geçerli bir e-posta yaz." }, { status: 400 });
  if (!validPassword(password)) return NextResponse.json({ error: "Şifre en az 8 karakter olmalı." }, { status: 400 });
  const { data: other } = await supabaseAdmin
    .from("students").select("id").ilike("email", email).is("deleted_at", null).neq("id", s.studentId).limit(1);
  if (other?.length) return NextResponse.json({ error: "Bu e-posta başka bir hesapta kayıtlı." }, { status: 409 });
  const { error } = await supabaseAdmin
    .from("students").update({ email, password_hash: hashPassword(password) }).eq("id", s.studentId);
  if (error) {
    const dup = (error as { code?: string }).code === "23505";
    return NextResponse.json({ error: dup ? "Bu e-posta başka bir hesapta kayıtlı." : error.message }, { status: dup ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}
