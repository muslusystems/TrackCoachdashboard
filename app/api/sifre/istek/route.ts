import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { tooMany } from "@/lib/password";
import { adminBot } from "@/lib/telegramBot";
import { sendPushToCoach } from "@/lib/push";
import { sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

// Şifresini unutan öğrenci:
//  - normalde e-postasına tek kullanımlık (2 saat geçerli) sıfırlama bağlantısı gider, koça bilgi verilir;
//  - { koc: true } ya da e-posta gönderilemezse istek koça düşer (koç bağlantı oluşturur).
// Hesap var mı yok mu ele verilmez.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase().slice(0, 200);
  const toCoach = b.koc === true;
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  const ok = NextResponse.json({ ok: true });
  if (!email || tooMany("sifre-istek-ip:" + ip, 10, 60 * 60 * 1000) || tooMany("sifre-istek:" + email, 5, 24 * 60 * 60 * 1000)) return ok;

  // Koç: yalnızca e-postaya bağlantı gider (Telegram'dan kayıtlı, e-postası olan koçlar da böylece ilk şifrelerini belirler).
  if (b.role === "coach") {
    const { data: coach } = await supabaseAdmin.from("coaches").select("id, name").ilike("email", email).limit(1).maybeSingle();
    if (!coach) return ok;
    const token = crypto.randomBytes(32).toString("hex");
    const link = `${new URL(req.url).origin}/sifre-yenile?t=${token}`;
    const nm = (coach as any).name || "Koç";
    const sentMail = await sendMail({
      to: email,
      subject: "TrackCoach şifre belirleme",
      text: `Merhaba ${nm},\n\nŞifreni belirlemek için bu bağlantıyı aç (2 saat geçerli, tek kullanımlık):\n${link}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`,
      html: `<p>Merhaba ${esc(nm)},</p><p>Şifreni belirlemek için aşağıdaki düğmeye tıkla (2 saat geçerli, tek kullanımlık):</p><p><a href="${link}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none">Yeni şifre belirle</a></p><p style="color:#666;font-size:13px">Bağlantı çalışmazsa şu adresi tarayıcına yapıştır:<br>${link}</p><p style="color:#666;font-size:13px">Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.</p>`,
    });
    if (sentMail) {
      await supabaseAdmin.from("coaches").update({
        reset_token_hash: crypto.createHash("sha256").update(token).digest("hex"),
        reset_expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      }).eq("id", (coach as any).id);
    }
    return ok;
  }

  const { data: stu } = await supabaseAdmin
    .from("students").select("id, name_surname, coach_id")
    .ilike("email", email).is("deleted_at", null).limit(1).maybeSingle();
  if (!stu || !stu.coach_id) return ok;

  const origin = new URL(req.url).origin;
  const name = stu.name_surname || "Bir öğrenci";
  let mailed = false;

  if (!toCoach) {
    const token = crypto.randomBytes(32).toString("hex");
    const link = `${origin}/sifre-yenile?t=${token}`;
    const safeName = esc(name);
    mailed = await sendMail({
      to: email,
      subject: "TrackCoach şifre sıfırlama",
      text: `Merhaba ${name},\n\nŞifreni yenilemek için bu bağlantıyı aç (2 saat geçerli, tek kullanımlık):\n${link}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, şifren değişmez.`,
      html: `<p>Merhaba ${safeName},</p><p>Şifreni yenilemek için aşağıdaki düğmeye tıkla (2 saat geçerli, tek kullanımlık):</p><p><a href="${link}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none">Yeni şifre belirle</a></p><p style="color:#666;font-size:13px">Bağlantı çalışmazsa şu adresi tarayıcına yapıştır:<br>${link}</p><p style="color:#666;font-size:13px">Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, şifren değişmez.</p>`,
    });
    if (mailed) {
      await supabaseAdmin.from("students").update({
        reset_token_hash: crypto.createHash("sha256").update(token).digest("hex"),
        reset_expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      }).eq("id", stu.id);
    }
  }

  // Yedek yol: e-posta gönderilemediyse ya da öğrenci "gelmedi" dediyse koça istek düşer.
  if (!mailed) {
    await supabaseAdmin.from("students").update({ reset_requested_at: new Date().toISOString() }).eq("id", stu.id);
  }

  const { data: coach } = await supabaseAdmin.from("coaches").select("telegram_id").eq("id", stu.coach_id).maybeSingle();
  const tg = (coach as any)?.telegram_id;
  const title = mailed ? "🔑 Şifre sıfırlama e-postası gönderildi" : "🔑 Şifre sıfırlama isteği";
  const text = mailed
    ? `🔑 ${name} için şifre sıfırlama bağlantısı e-postasına gönderildi. Sen yapmadıysan haberin olsun.`
    : `🔑 ${name} şifre sıfırlama istedi.\nOnaylamak için: ${origin}/kayit-talepleri`;
  // Yanıt dönmeden önce bildirimleri bekle (sunucusuz ortamda arka plan işi yanıttan sonra kesilir)
  await Promise.allSettled([
    sendPushToCoach(stu.coach_id, { title, body: name, url: "/kayit-talepleri", tag: "sifre-istegi" }),
    tg ? adminBot("sendMessage", { chat_id: String(tg), text }) : Promise.resolve(),
  ]);
  return ok;
}
