import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hashPassword, validPassword, tooMany } from "@/lib/password";

export const dynamic = "force-dynamic";
const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

// Öğrenci koçun verdiği tek kullanımlık bağlantıyla yeni şifre belirler.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const token = String(b.token || "");
  const password = String(b.password || "");
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  if (tooMany("sifre-yenile:" + ip, 20, 60 * 60 * 1000)) return NextResponse.json({ error: "Çok fazla deneme." }, { status: 429 });
  if (!/^[0-9a-f]{64}$/.test(token)) return NextResponse.json({ error: "Bağlantı geçersiz." }, { status: 400 });
  if (!validPassword(password)) return NextResponse.json({ error: "Şifre en az 8 karakter olmalı." }, { status: 400 });

  const h = hashToken(token);
  // Koç bağlantısı mı?
  const { data: kc } = await supabaseAdmin.from("coaches").select("id, reset_expires_at").eq("reset_token_hash", h).maybeSingle();
  if (kc) {
    if (!(kc as any).reset_expires_at || new Date((kc as any).reset_expires_at).getTime() < Date.now()) {
      return NextResponse.json({ error: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Giriş ekranından yenisini iste." }, { status: 400 });
    }
    const { data: u } = await supabaseAdmin
      .from("coaches").update({ password_hash: hashPassword(password), reset_token_hash: null, reset_expires_at: null })
      .eq("id", (kc as any).id).eq("reset_token_hash", h).select("id");
    if (!u?.length) return NextResponse.json({ error: "Bağlantı daha önce kullanılmış." }, { status: 400 });
    return NextResponse.json({ ok: true, role: "coach" });
  }
  const { data: stu } = await supabaseAdmin
    .from("students").select("id, reset_expires_at").eq("reset_token_hash", h).is("deleted_at", null).maybeSingle();
  if (!stu || !stu.reset_expires_at || new Date(stu.reset_expires_at).getTime() < Date.now()) {
    return NextResponse.json({ error: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Koçundan yenisini iste." }, { status: 400 });
  }
  // Koşullu güncelleme: bağlantı tek kullanımlık
  const { data: upd } = await supabaseAdmin
    .from("students")
    .update({ password_hash: hashPassword(password), reset_token_hash: null, reset_expires_at: null, reset_requested_at: null })
    .eq("id", stu.id).eq("reset_token_hash", h).select("id");
  if (!upd?.length) return NextResponse.json({ error: "Bağlantı daha önce kullanılmış." }, { status: 400 });
  return NextResponse.json({ ok: true, role: "student" });
}
