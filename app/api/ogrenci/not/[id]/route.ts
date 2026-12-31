import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import { NOTE_BUCKET } from "@/lib/notes";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Öğrenci notu indirir: görüldü olarak işaretlenir, kısa ömürlü indirme adresine yönlendirilir.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const s = await getStudentSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const { data: rec } = await supabaseAdmin
    .from("study_note_students").select("note_id, seen_at").eq("note_id", params.id).eq("student_id", s.studentId).maybeSingle();
  if (!rec) return NextResponse.json({ error: "Not bulunamadı" }, { status: 404 });
  const { data: note } = await supabaseAdmin
    .from("study_notes").select("file_path, file_name, ready").eq("id", params.id).maybeSingle();
  if (!note || !note.ready) return NextResponse.json({ error: "Not bulunamadı" }, { status: 404 });
  const { data: signed } = await supabaseAdmin.storage
    .from(NOTE_BUCKET).createSignedUrl(note.file_path, 120, { download: note.file_name });
  if (!signed?.signedUrl) return NextResponse.json({ error: "Dosya alınamadı" }, { status: 502 });
  if (!rec.seen_at) {
    await supabaseAdmin
      .from("study_note_students").update({ seen_at: new Date().toISOString() })
      .eq("note_id", params.id).eq("student_id", s.studentId).is("seen_at", null);
  }
  return NextResponse.redirect(signed.signedUrl, 302);
}
