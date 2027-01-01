import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

// Koç: { action: "olustur" } tek kullanımlık sıfırlama bağlantısı üretir (48 saat geçerli);
//      { action: "yoksay" } isteği kapatır. Öğrencinin verileri (ödev, sonuç, kredi) değişmez.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const { data: stu } = await supabaseAdmin
    .from("students").select("id").eq("id", params.id).eq("coach_id", s.coachId).is("deleted_at", null).maybeSingle();
  if (!stu) return NextResponse.json({ error: "Öğrenci bulunamadı" }, { status: 404 });

  if (b.action === "yoksay") {
    await supabaseAdmin.from("students").update({ reset_requested_at: null }).eq("id", stu.id);
    return NextResponse.json({ ok: true });
  }
  if (b.action !== "olustur") return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });

  const token = crypto.randomBytes(32).toString("hex");
  const { error } = await supabaseAdmin.from("students").update({
    reset_token_hash: hashToken(token),
    reset_expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    reset_requested_at: null,
  }).eq("id", stu.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, link: `${new URL(req.url).origin}/sifre-yenile?t=${token}` });
}
