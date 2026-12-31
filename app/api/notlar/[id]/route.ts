import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { NOTE_BUCKET } from "@/lib/notes";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const { data: note } = await supabaseAdmin
    .from("study_notes").select("id, file_path").eq("id", params.id).eq("coach_id", s.coachId).maybeSingle();
  if (!note) return NextResponse.json({ error: "Not bulunamadı" }, { status: 404 });
  if (note.file_path && note.file_path !== "pending") await supabaseAdmin.storage.from(NOTE_BUCKET).remove([note.file_path]);
  await supabaseAdmin.from("study_notes").delete().eq("id", note.id);
  return NextResponse.json({ ok: true });
}
