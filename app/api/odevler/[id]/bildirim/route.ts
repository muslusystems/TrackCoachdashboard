import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { sendPushToStudent } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Koç ödev atadıktan sonra çağırır: atanan öğrencilere uygulama bildirimi gider.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { data: a } = await supabaseAdmin
    .from("assignments")
    .select("id, title, mode")
    .eq("id", params.id)
    .eq("coach_id", session.coachId)
    .maybeSingle();
  if (!a) return NextResponse.json({ error: "Ödev bulunamadı" }, { status: 404 });
  const { data: links } = await supabaseAdmin
    .from("student_assignments")
    .select("student_id")
    .eq("assignment_id", a.id)
    .eq("status", "pending");
  const ids = Array.from(new Set((links || []).map((l) => l.student_id as string)));
  let sent = 0;
  await Promise.all(
    ids.map(async (sid) => {
      try {
        const r = await sendPushToStudent(sid, {
          title: a.mode === "online" ? "📝 Yeni online test" : "📚 Yeni ödevin var",
          body: String(a.title || "Ödev"),
          url: a.mode === "online" ? `/ogrenci/test/${a.id}` : "/ogrenci/bekleyen",
          tag: `odev-${a.id}`,
        });
        sent += r.sent;
      } catch {
        /* tek öğrencinin hatası diğerlerini durdurmasın */
      }
    })
  );
  return NextResponse.json({ ok: true, students: ids.length, sent });
}
