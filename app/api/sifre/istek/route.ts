import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { tooMany } from "@/lib/password";
import { adminBot } from "@/lib/telegramBot";
import { sendPushToCoach } from "@/lib/push";

export const dynamic = "force-dynamic";

// Şifresini unutan öğrenci koçuna sıfırlama isteği gönderir. Hesap var mı yok mu ele verilmez.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  const ok = NextResponse.json({ ok: true });
  if (!email || tooMany("sifre-istek-ip:" + ip, 10, 60 * 60 * 1000) || tooMany("sifre-istek:" + email, 3, 24 * 60 * 60 * 1000)) return ok;

  const { data: stu } = await supabaseAdmin
    .from("students").select("id, name_surname, coach_id, password_hash")
    .ilike("email", email).is("deleted_at", null).limit(1).maybeSingle();
  if (!stu || !stu.coach_id) return ok;

  await supabaseAdmin.from("students").update({ reset_requested_at: new Date().toISOString() }).eq("id", stu.id);
  const name = stu.name_surname || "Bir öğrenci";
  const { data: coach } = await supabaseAdmin.from("coaches").select("telegram_id").eq("id", stu.coach_id).maybeSingle();
  const tg = (coach as any)?.telegram_id;
  // Yanıt dönmeden önce bildirimleri bekle (sunucusuz ortamda arka plan işi yanıttan sonra kesilir)
  await Promise.allSettled([
    sendPushToCoach(stu.coach_id, { title: "🔑 Şifre sıfırlama isteği", body: name, url: "/kayit-talepleri", tag: "sifre-istegi" }),
    tg ? adminBot("sendMessage", { chat_id: String(tg), text: `🔑 ${name} şifre sıfırlama istedi.\nOnaylamak için: ${new URL(req.url).origin}/kayit-talepleri` }) : Promise.resolve(),
  ]);
  return ok;
}
