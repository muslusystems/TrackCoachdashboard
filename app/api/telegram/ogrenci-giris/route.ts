import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { checkSecret } from "@/lib/telegramBot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EXPIRY_MS = 10 * 60 * 1000; // poll ile aynı: 10 dakika

// n8n (öğrenci botu): "/start login_<nonce>" gelince çağrılır, öğrencinin dashboard girişini onaylar.
// Gövde: { nonce, studentTelegramId }  →  { ok: true } ya da { ok: false, reason }
// reason: "not_found" | "expired" | "no_student" | "not_student_login"
export async function POST(req: Request) {
  if (!checkSecret(req)) return new Response("Yetkisiz", { status: 401 });
  const b = await req.json().catch(() => null);
  if (!b?.nonce || !b?.studentTelegramId) {
    return NextResponse.json({ error: "Eksik alan" }, { status: 400 });
  }

  const { data: token } = await supabaseAdmin
    .from("login_tokens")
    .select("*")
    .eq("nonce", String(b.nonce))
    .maybeSingle();
  if (!token) return NextResponse.json({ ok: false, reason: "not_found" });
  if (token.role !== "student") return NextResponse.json({ ok: false, reason: "not_student_login" });
  if (Date.now() - new Date(token.created_at).getTime() > EXPIRY_MS) {
    return NextResponse.json({ ok: false, reason: "expired" });
  }

  const { data: stu } = await supabaseAdmin
    .from("students")
    .select("id")
    .eq("telegram_id", String(b.studentTelegramId))
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();
  if (!stu) return NextResponse.json({ ok: false, reason: "no_student" });

  const { error } = await supabaseAdmin
    .from("login_tokens")
    .update({ status: "confirmed", student_id: stu.id })
    .eq("nonce", String(b.nonce))
    .eq("status", "pending");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
