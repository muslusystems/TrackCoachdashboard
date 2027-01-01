import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Koç kaydı onaylar (öğrenci oluşur) ya da reddeder (kayıt silinir): { action: "onayla"|"reddet", classId? }
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const b = await req.json().catch(() => ({}));

  const { data: reg } = await supabaseAdmin
    .from("student_registrations").select("*").eq("id", params.id).eq("coach_id", s.coachId).maybeSingle();
  if (!reg) return NextResponse.json({ error: "Kayıt bulunamadı (başka biri işlemiş olabilir)" }, { status: 404 });

  if (b.action === "reddet") {
    await supabaseAdmin.from("student_registrations").delete().eq("id", reg.id);
    return NextResponse.json({ ok: true });
  }
  if (b.action !== "onayla") return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });

  let classId: string | null = null;
  if (b.classId && UUID.test(String(b.classId))) {
    const { data: c } = await supabaseAdmin.from("classes").select("id").eq("id", b.classId).eq("coach_id", s.coachId).maybeSingle();
    classId = c ? (c as any).id : null;
  }
  // Süre/kredi verilmez: kredi atanana kadar test çözemez (mevcut kuralla aynı).
  const { error } = await supabaseAdmin.from("students").insert({
    name_surname: reg.name_surname,
    coach_id: s.coachId,
    class_id: classId,
    status: "active",
    email: reg.email,
    password_hash: reg.password_hash,
    license_end_date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  });
  if (error) {
    const dup = (error as { code?: string }).code === "23505";
    return NextResponse.json({ error: dup ? "Bu e-posta başka bir öğrencide kayıtlı." : error.message }, { status: dup ? 409 : 500 });
  }
  await supabaseAdmin.from("student_registrations").delete().eq("id", reg.id);
  return NextResponse.json({ ok: true });
}
