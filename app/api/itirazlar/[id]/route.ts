import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { sendPushToStudent } from "@/lib/push";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Koç itirazı düzeltir ya da reddeder. Botla aynı alanlar yazılır (objection_status, score_data, coach_note...).
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Geçersiz kayıt" }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");

  const { data: sub } = await supabaseAdmin
    .from("submissions")
    .select("id, student_id, assignment_id, score_data, original_score_data, objection_status")
    .eq("id", params.id)
    .maybeSingle();
  if (!sub) return NextResponse.json({ error: "Teslim bulunamadı" }, { status: 404 });
  const { data: stu } = await supabaseAdmin
    .from("students")
    .select("coach_id")
    .eq("id", sub.student_id)
    .maybeSingle();
  if (!stu || stu.coach_id !== session.coachId) return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  if (sub.objection_status !== "pending") {
    return NextResponse.json({ error: "Bu itiraz daha önce sonuçlandırılmış." }, { status: 409 });
  }

  const { data: a } = await supabaseAdmin.from("assignments").select("title").eq("id", sub.assignment_id).maybeSingle();
  const note = String(body.note || "").trim().slice(0, 500) || null;

  if (action === "reddet") {
    const { data: upd } = await supabaseAdmin
      .from("submissions")
      .update({ objection_status: "rejected", coach_note: note })
      .eq("id", sub.id)
      .eq("objection_status", "pending")
      .select("id");
    if (!upd?.length) return NextResponse.json({ error: "Bu itiraz daha önce sonuçlandırılmış." }, { status: 409 });
    await sendPushToStudent(sub.student_id, {
      title: "İtirazın incelendi",
      body: (a?.title || "Ödev") + ": sonucun değişmedi.",
      url: "/ogrenci/teslimler?ac=" + sub.assignment_id,
    }).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  if (action === "duzelt") {
    const correct = Number(body.correct);
    const wrong = Number(body.wrong);
    const list: number[] = Array.isArray(body.wrongQuestions) ? body.wrongQuestions.map(Number) : [];
    if (!Number.isInteger(correct) || !Number.isInteger(wrong) || correct < 0 || wrong < 0 || correct + wrong > 500) {
      return NextResponse.json({ error: "Doğru ve yanlış sayısı geçersiz." }, { status: 400 });
    }
    if (list.some((n) => !Number.isInteger(n) || n < 1) || new Set(list).size !== list.length) {
      return NextResponse.json({ error: "Yanlış soru numaraları geçersiz." }, { status: 400 });
    }
    if (list.length !== wrong) {
      return NextResponse.json({ error: `${wrong} yanlış yazdın ama ${list.length} soru numarası girdin.` }, { status: 400 });
    }
    const prev = (sub.score_data || {}) as { blank_count?: number };
    const score: Record<string, unknown> = { correct_count: correct, wrong_count: wrong, wrong_questions: [...list].sort((x, y) => x - y) };
    if (prev.blank_count != null) score.blank_count = prev.blank_count;
    const { data: upd } = await supabaseAdmin
      .from("submissions")
      .update({
        original_score_data: sub.original_score_data ?? sub.score_data ?? null,
        score_data: score,
        objection_status: "resolved",
        coach_note: note,
        corrected_at: new Date().toISOString(),
      })
      .eq("id", sub.id)
      .eq("objection_status", "pending")
      .select("id");
    if (!upd?.length) return NextResponse.json({ error: "Bu itiraz daha önce sonuçlandırılmış." }, { status: 409 });
    await sendPushToStudent(sub.student_id, {
      title: "✏️ İtirazın değerlendirildi",
      body: (a?.title || "Ödev") + ": yeni sonuç " + correct + " doğru, " + wrong + " yanlış.",
      url: "/ogrenci/teslimler?ac=" + sub.assignment_id,
    }).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });
}
