import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import { scoreAnswers, type AnswerKey } from "@/lib/answerKey";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// :id = assignments.id. Öğrencinin kendi atamasını ve online ödevi doğrular.
async function load(assignmentId: string, studentId: string) {
  const { data: a } = await supabaseAdmin
    .from("assignments")
    .select("id, title, mode, answer_key_json, duration_minutes, deleted_at")
    .eq("id", assignmentId)
    .maybeSingle();
  if (!a || a.deleted_at || a.mode !== "online" || !a.answer_key_json) return null;
  const { data: sa } = await supabaseAdmin
    .from("student_assignments")
    .select("id, status, started_at, deadline_at, answers_json")
    .eq("assignment_id", assignmentId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (!sa) return null;
  return { a, sa };
}

const clean = (raw: unknown, key: AnswerKey) => {
  const out: Record<string, string> = {};
  if (raw && typeof raw === "object")
    for (const [n, v] of Object.entries(raw as Record<string, unknown>))
      if (key[n] && typeof v === "string" && /^[A-E]$/.test(v)) out[n] = v;
  return out;
};

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const s = await getStudentSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  if (!UUID.test(params.id)) return NextResponse.json({ error: "Bulunamadı" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const ctx = await load(params.id, s.studentId);
  if (!ctx) return NextResponse.json({ error: "Test bulunamadı" }, { status: 404 });
  const { a, sa } = ctx;
  const key = a.answer_key_json as AnswerKey;
  if (sa.status === "completed") return NextResponse.json({ error: "Bu test teslim edildi" }, { status: 409 });
  const now = new Date();

  if (body.action === "start") {
    if (sa.started_at) return NextResponse.json({ ok: true });
    const { data: stu } = await supabaseAdmin.from("students").select("license_end_date").eq("id", s.studentId).maybeSingle();
    const end = stu?.license_end_date as string | null;
    const today = now.toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
    if (!end || end < today) return NextResponse.json({ error: "Lisans süren dolmuş. Koçunla iletişime geç." }, { status: 403 });
    const deadline = a.duration_minutes ? new Date(now.getTime() + a.duration_minutes * 60000).toISOString() : null;
    await supabaseAdmin
      .from("student_assignments")
      .update({ started_at: now.toISOString(), deadline_at: deadline, answers_json: {} })
      .eq("id", sa.id);
    return NextResponse.json({ ok: true });
  }

  if (!sa.started_at) return NextResponse.json({ error: "Test başlatılmadı" }, { status: 409 });
  const expired = sa.deadline_at && new Date(sa.deadline_at).getTime() + 5000 < now.getTime();

  if (body.action === "save") {
    if (expired) return NextResponse.json({ error: "Süre doldu", expired: true }, { status: 409 });
    await supabaseAdmin
      .from("student_assignments")
      .update({ answers_json: clean(body.answers, key) })
      .eq("id", sa.id);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "finish") {
    // Süre dolduysa yalnızca kaydedilmiş cevaplar sayılır.
    const answers = expired ? clean(sa.answers_json, key) : clean(body.answers ?? sa.answers_json, key);
    const score = scoreAnswers(key, answers);
    // Çift teslimi önle: yalnızca hâlâ pending ise tamamla.
    const { data: upd } = await supabaseAdmin
      .from("student_assignments")
      .update({ status: "completed", answers_json: answers })
      .eq("id", sa.id)
      .eq("status", "pending")
      .select("id");
    if (!upd?.length) return NextResponse.json({ error: "Bu test teslim edildi" }, { status: 409 });
    const parts = [`${score.correct_count} doğru, ${score.wrong_count} yanlış, ${score.blank_count} boş.`];
    if (score.wrong_questions.length) parts.push(`Yanlış yapılan sorular: ${score.wrong_questions.join(", ")}.`);
    const analysis = JSON.stringify({
      correct_count: score.correct_count,
      wrong_count: score.wrong_count,
      wrong_questions: score.wrong_questions,
      comment: parts.join(" ") + "\nSoru bazlı açıklamalar hazırlanıyor; birkaç dakika sonra bu sayfayı yenile.",
    });
    const { data: sub, error } = await supabaseAdmin
      .from("submissions")
      .insert({
        student_id: s.studentId,
        assignment_id: a.id,
        drive_photo_url: "Online test",
        score_data: {
          correct_count: score.correct_count,
          wrong_count: score.wrong_count,
          blank_count: score.blank_count,
          wrong_questions: score.wrong_questions,
        },
        gemini_analysis: analysis,
      })
      .select("id")
      .single();
    if (error) {
      await supabaseAdmin.from("student_assignments").update({ status: "pending" }).eq("id", sa.id);
      return NextResponse.json({ error: "Kaydedilemedi, tekrar dene" }, { status: 500 });
    }
    // Soru bazlı yapay zekâ yorumu (n8n arka planda yazar; hata olursa ilk yorum kalır).
    const base = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
    const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET || process.env.TRACKCOACH_WEBHOOK_SECRET;
    if (base && secret && sub?.id) {
      try {
        await fetch(base.replace(/[^/]+\/?$/, "online-yorum"), {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-trackcoach-secret": secret },
          body: JSON.stringify({
            submissionId: sub.id,
            assignmentId: a.id,
            key,
            answers,
            correct: score.correct_count,
            wrong: score.wrong_count,
            blank: score.blank_count,
            wrongQuestions: score.wrong_questions,
          }),
          signal: AbortSignal.timeout(8000),
        });
      } catch {
        /* yorum gelmezse ilk özet kalır */
      }
    }
    return NextResponse.json({ ok: true, ...score, total: Object.keys(key).length });
  }

  return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });
}
