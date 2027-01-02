import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { isAdminCoach } from "@/lib/admin";
import { createCoachFolders } from "@/lib/kocKlasor";
import { sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Yönetici koç başvurusunu onaylar (koç hesabı + Drive klasörleri) ya da reddeder: { action: "onayla"|"reddet" }
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!(await isAdminCoach(s.coachId))) return NextResponse.json({ error: "Yönetici değilsin" }, { status: 403 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const b = await req.json().catch(() => ({}));

  const { data: reg } = await supabaseAdmin.from("coach_registrations").select("*").eq("id", params.id).maybeSingle();
  if (!reg) return NextResponse.json({ error: "Başvuru bulunamadı (başka biri işlemiş olabilir)" }, { status: 404 });
  const r = reg as any;

  if (b.action === "reddet") {
    await supabaseAdmin.from("coach_registrations").delete().eq("id", r.id);
    return NextResponse.json({ ok: true });
  }
  if (b.action !== "onayla") return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });

  const { data: dup } = await supabaseAdmin.from("coaches").select("id").ilike("email", r.email).limit(1);
  if (dup?.length) return NextResponse.json({ error: "Bu e-posta başka bir koçta kayıtlı." }, { status: 409 });

  const { data: coach, error } = await supabaseAdmin
    .from("coaches").insert({ name: r.name, email: r.email, password_hash: r.password_hash }).select("id").single();
  if (error || !coach) return NextResponse.json({ error: error?.message || "Koç oluşturulamadı" }, { status: 500 });
  await supabaseAdmin.from("coach_registrations").delete().eq("id", r.id);

  // Drive klasörleri (bot kaydıyla aynı); başarısız olsa da hesap açık kalır.
  const folders = await createCoachFolders((coach as any).id, r.name);

  const origin = new URL(req.url).origin;
  const mailed = await sendMail({
    to: r.email,
    subject: "TrackCoach koç hesabın onaylandı",
    text: `Merhaba ${r.name},\n\nKoç hesabın onaylandı. E-postan ve şifrenle giriş yapabilirsin:\n${origin}/login`,
    html: `<p>Merhaba ${String(r.name).replace(/[&<>"]/g, "")},</p><p>Koç hesabın onaylandı. E-postan ve şifrenle giriş yapabilirsin:</p><p><a href="${origin}/login" style="display:inline-block;background:#1d4ed8;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none">Giriş yap</a></p>`,
  });
  return NextResponse.json({ ok: true, folders, mailed });
}
