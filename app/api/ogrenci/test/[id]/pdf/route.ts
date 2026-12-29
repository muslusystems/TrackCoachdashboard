import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Öğrencinin kendi atanmış testinin soru PDF'ini sayfa içinde gösterir.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const s = await getStudentSession();
  if (!s) return new Response("Yetkisiz", { status: 401 });
  const { data: sa } = await supabaseAdmin
    .from("student_assignments").select("id").eq("assignment_id", params.id).eq("student_id", s.studentId).maybeSingle();
  if (!sa) return new Response("Bulunamadı", { status: 404 });
  const { data: a } = await supabaseAdmin
    .from("assignments").select("drive_pdf_url").eq("id", params.id).maybeSingle();
  const fileId = String(a?.drive_pdf_url || "").match(/\/d\/([\w-]+)/)?.[1];
  if (!fileId) return new Response("Dosya yok", { status: 404 });
  const up = await fetch(`https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`, { redirect: "follow" });
  if (!up.ok || !up.body) return new Response("Dosya alınamadı", { status: 502 });
  return new Response(up.body, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": "inline", "Cache-Control": "private, max-age=300" },
  });
}
