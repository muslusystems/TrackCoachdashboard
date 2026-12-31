import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { sendPushToStudent } from "@/lib/push";
import { NOTE_BUCKET, NOTE_EXT, NOTE_MAX_BYTES, safeFileName } from "@/lib/notes";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Koçun çalışma notları ve her birinin öğrenci görüntüleme durumu.
export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { data: notes, error } = await supabaseAdmin
    .from("study_notes")
    .select("id, title, description, file_name, file_size, created_at")
    .eq("coach_id", s.coachId)
    .eq("ready", true)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const ids = (notes || []).map((n) => n.id);
  const { data: rec } = ids.length
    ? await supabaseAdmin.from("study_note_students").select("note_id, student_id, seen_at").in("note_id", ids)
    : { data: [] as any[] };
  const sids = [...new Set((rec || []).map((r: any) => r.student_id))];
  const { data: stus } = sids.length
    ? await supabaseAdmin.from("students").select("id, name_surname").in("id", sids)
    : { data: [] as any[] };
  const names = new Map((stus || []).map((x: any) => [x.id as string, x.name_surname as string]));
  const items = (notes || []).map((n) => ({
    ...n,
    students: (rec || [])
      .filter((r: any) => r.note_id === n.id)
      .map((r: any) => ({ id: r.student_id, name: names.get(r.student_id) || "Öğrenci", seenAt: r.seen_at }))
      .sort((a: any, b: any) => a.name.localeCompare(b.name, "tr")),
  }));
  return NextResponse.json({ items });
}

async function resolveStudents(coachId: string, body: any): Promise<string[]> {
  if (body.classId && UUID.test(String(body.classId))) {
    const { data } = await supabaseAdmin
      .from("students").select("id").eq("coach_id", coachId).eq("class_id", body.classId).is("deleted_at", null);
    return (data || []).map((x: any) => x.id);
  }
  const ids: string[] = Array.isArray(body.studentIds) ? body.studentIds.filter((x: unknown) => UUID.test(String(x))) : [];
  if (!ids.length) return [];
  const { data } = await supabaseAdmin
    .from("students").select("id").eq("coach_id", coachId).in("id", ids).is("deleted_at", null);
  return (data || []).map((x: any) => x.id);
}

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = await req.json().catch(() => ({}));

  // 1. adım: kayıt aç, tarayıcıya doğrudan yükleme adresi ver (Vercel gövde sınırına takılmamak için)
  if (body.action === "init") {
    const title = String(body.title || "").trim().slice(0, 120);
    const description = String(body.description || "").trim().slice(0, 500) || null;
    const fileName = String(body.fileName || "");
    const size = Number(body.size) || 0;
    if (!title) return NextResponse.json({ error: "Başlık yaz." }, { status: 400 });
    const { ext, safe } = safeFileName(fileName);
    if (!NOTE_EXT.includes(ext)) return NextResponse.json({ error: "Bu dosya türü desteklenmiyor (PDF, Word, PowerPoint, Excel ya da görsel)." }, { status: 400 });
    if (size <= 0 || size > NOTE_MAX_BYTES) return NextResponse.json({ error: "Dosya 50 MB'tan küçük olmalı." }, { status: 400 });
    const targets = await resolveStudents(s.coachId, body);
    if (!targets.length) return NextResponse.json({ error: "Not atanacak öğrenci bulunamadı." }, { status: 400 });

    const { data: note, error } = await supabaseAdmin
      .from("study_notes")
      .insert({ coach_id: s.coachId, title, description, file_path: "pending", file_name: fileName.slice(0, 200), file_size: size })
      .select("id").single();
    if (error || !note) return NextResponse.json({ error: error?.message || "Kayıt açılamadı" }, { status: 500 });
    const path = `${s.coachId}/${note.id}/${safe}`;
    const { data: up, error: upErr } = await supabaseAdmin.storage.from(NOTE_BUCKET).createSignedUploadUrl(path);
    if (upErr || !up) {
      await supabaseAdmin.from("study_notes").delete().eq("id", note.id);
      return NextResponse.json({ error: "Yükleme adresi alınamadı: " + (upErr?.message || "") }, { status: 500 });
    }
    await supabaseAdmin.from("study_notes").update({ file_path: path }).eq("id", note.id);
    await supabaseAdmin.from("study_note_students").insert(targets.map((sid) => ({ note_id: note.id, student_id: sid })));
    return NextResponse.json({ noteId: note.id, signedUrl: up.signedUrl, count: targets.length });
  }

  // 2. adım: dosya yüklendi; doğrula, yayınla, öğrencilere bildir
  if (body.action === "finish") {
    const id = String(body.noteId || "");
    if (!UUID.test(id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
    const { data: note } = await supabaseAdmin
      .from("study_notes").select("id, title, file_path, ready").eq("id", id).eq("coach_id", s.coachId).maybeSingle();
    if (!note) return NextResponse.json({ error: "Not bulunamadı" }, { status: 404 });
    if (note.ready) return NextResponse.json({ ok: true });
    const { data: signed } = await supabaseAdmin.storage.from(NOTE_BUCKET).createSignedUrl(note.file_path, 30);
    if (!signed?.signedUrl) return NextResponse.json({ error: "Dosya yüklenemedi, tekrar dene." }, { status: 400 });
    await supabaseAdmin.from("study_notes").update({ ready: true }).eq("id", id);
    const { data: rec } = await supabaseAdmin.from("study_note_students").select("student_id").eq("note_id", id);
    const sids = (rec || []).map((r: any) => r.student_id as string);
    await Promise.all(
      sids.map((sid) =>
        sendPushToStudent(sid, { title: "📚 Yeni çalışma notun var", body: note.title, url: "/ogrenci/notlar", tag: "calisma-notu" }).catch(() => {})
      )
    );
    // Telegram bildirimi n8n akışı üzerinden (varsa); başarısız olursa not yine atanmış kalır.
    let telegram = false;
    try {
      const hook = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
      const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET;
      if (hook && secret && sids.length) {
        const { data: stus } = await supabaseAdmin.from("students").select("telegram_id").in("id", sids);
        const chatIds = (stus || []).map((x: any) => x.telegram_id).filter(Boolean).map(String);
        if (chatIds.length) {
          const r = await fetch(hook.replace(/[^/]+\/?$/, "calisma-notu-bildir"), {
            method: "POST",
            headers: { "content-type": "application/json", "x-trackcoach-secret": secret },
            body: JSON.stringify({ title: note.title, chatIds }),
          });
          telegram = r.ok;
        }
      }
    } catch { /* yok say */ }
    return NextResponse.json({ ok: true, telegram });
  }
  return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });
}
